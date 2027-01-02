import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { Terminal as Xterm } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import { getAuthToken } from "../../lib/auth";
import { ApiError, apiFetch } from "../../lib/api";
import { getCurrentPlaygroundGuestToken, getPlaygroundGuestToken, guestTerminalRoute, invalidateGuestGrant } from "../../lib/playgroundGuest";
import { forgetTerminalRecord, loadTerminalRecord, rollTerminalTranscript, saveTerminalRecord } from "../../lib/playgroundTerminalStorage";

export interface TerminalStart { files: Record<string, string>; dirs: string[]; command?: string; background?: boolean }
export interface LiveTerminalHandle {
  start(snapshot: TerminalStart): void;
  print(text: string): void;
  focus(): void;
  interrupt(): void;
  close(): void;
}
export type TerminalToolbarState = "idle" | "busy" | "connected";
type TerminalState = "idle" | "connecting" | "live";
type Packet = { data: string; cursor: number; closed: boolean; reset?: boolean; longPoll?: boolean; interrupted?: boolean; running?: boolean; reason?: "idle" | "expired" | "exit" | "output" | "error" };
const accountRoute = "/api/playground/terminal";
const dataToBytes = (data: string) => Uint8Array.from(atob(data), char => char.charCodeAt(0));
const sendBytes = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

export const LiveTerminal = forwardRef<LiveTerminalHandle, {
  onInputStart(): boolean; signedIn: boolean; tabId: number; sessionKey?: string;
  onToolbarState(tabId: number, state: TerminalToolbarState): void;
}>(
function LiveTerminal({ onInputStart, signedIn, tabId, onToolbarState, sessionKey: storageKey }, ref) {
  const sessionKey = storageKey ? (signedIn ? storageKey : "guest:" + storageKey) : undefined;
  const route = signedIn ? accountRoute : guestTerminalRoute;
  const accountCredentials = useMemo<{ cached: string | null; pending: Promise<string | null> | null }>(
    () => ({ cached: null, pending: null }), [signedIn],
  );
  const api = useCallback(async <T,>(path: string, init?: RequestInit) => {
    if (!signedIn) {
      const current = path === guestTerminalRoute ? await getPlaygroundGuestToken() : getCurrentPlaygroundGuestToken();
      if (!current) throw new ApiError(410, "Your guest session ended. Use Run to start again.");
      try {
        return await apiFetch<T>(path, current, init);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401 && !init?.signal?.aborted) {
          invalidateGuestGrant(current);
          // An old terminal ID cannot be authorized by a replacement grant.
          if (path !== guestTerminalRoute) throw new ApiError(410, "Your guest session ended. Use Run to start again.");
          return apiFetch<T>(path, await getPlaygroundGuestToken(), init);
        }
        throw error;
      }
    }
    const token = async () => {
      accountCredentials.pending ??= getAuthToken().finally(() => { accountCredentials.pending = null; });
      return await accountCredentials.pending;
    };
    const current = accountCredentials.cached || await token();
    accountCredentials.cached = current;
    try {
      return await apiFetch<T>(path, current, init);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401 && current && !init?.signal?.aborted) {
        const renewed = accountCredentials.cached && accountCredentials.cached !== current ? accountCredentials.cached : await token();
        accountCredentials.cached = renewed;
        if (renewed && renewed !== current) return apiFetch<T>(path, renewed, init);
      }
      throw error;
    }
  }, [signedIn, accountCredentials]);
  const host = useRef<HTMLDivElement>(null);
  const term = useRef<Xterm | null>(null);
  const lifecycle = useRef({
    version: 0, id: "", queue: Promise.resolve(), cursor: 0,
    writes: [] as Uint8Array[], dimensions: null as { cols: number; rows: number } | null, writing: false,
  });
  const startQueue = useRef(Promise.resolve());
  const startRevision = useRef(0);
  const pendingOpen = useRef(false);
  const requireRun = useRef(false);
  const programRunning = useRef(false);
  const hasOutput = useRef(false);
  const transcript = useRef<Uint8Array>(new Uint8Array());
  const saveTimer = useRef<number | undefined>(undefined);
  const discarded = useRef(false);
  const resuming = useRef(false);
  const typedAction = useRef({ onInputStart });
  useEffect(() => { typedAction.current = {onInputStart}; }, [onInputStart]);
  const rerunSupported = useRef<boolean | undefined>(undefined);
  const rerunning = useRef(false);
  const inputPump = useRef<{text: string; timer?: number}>({text: ""});
  const lastInput = useRef(0);
  const wakeReader = useRef<(() => void) | null>(null);
  const [applying, setApplying] = useState(false);
  const [status, setStatus] = useState<TerminalState>("idle");
  const [announcement, setAnnouncement] = useState("");
  const pollAbort = useRef<AbortController | null>(null);
  useEffect(() => {
    onToolbarState(tabId, status === "connecting" || applying ? "busy" : status === "live" ? "connected" : "idle");
  }, [status, applying, tabId, onToolbarState]);

  function persistTerminal() {
    window.clearTimeout(saveTimer.current);
    saveTimer.current = undefined;
    if (discarded.current) return;
    const life = lifecycle.current;
    if (!life.id && !transcript.current.length && !requireRun.current) return;
    saveTerminalRecord(sessionKey, {
      sessionId: life.id, cursor: life.cursor, transcript: transcript.current,
      running: programRunning.current, interrupted: requireRun.current,
    });
  }
  function persistSoon() {
    saveTimer.current ??= window.setTimeout(persistTerminal, 200);
  }

  const release = (id: string) => {
    return id ? api(route + "/" + encodeURIComponent(id), { method: "DELETE", keepalive: true }).catch(() => {}) : Promise.resolve();
  };
  const resetSession = (preserveInput = false) => {
    pollAbort.current?.abort();
    wakeReader.current?.();
    window.clearTimeout(inputPump.current.timer);
    inputPump.current = {text: preserveInput ? inputPump.current.text : ""};
    rerunning.current = false;
    resuming.current = false;
    const life = lifecycle.current;
    life.version++;
    const released = release(life.id);
    life.id = "";
    life.queue = Promise.resolve();
    life.writes = [];
    life.dimensions = null;
    life.writing = false;
    life.cursor = 0;
    return { version: life.version, released };
  };
  function writeOutput(bytes: Uint8Array) {
    if (!bytes.length) return;
    term.current?.write(bytes);
    transcript.current = rollTerminalTranscript(transcript.current, bytes);
    hasOutput.current = true;
    persistSoon();
  }
  const encoder = new TextEncoder();
  const print = (text: string) => {
    writeOutput(encoder.encode((hasOutput.current ? "\r\n" : "") + text.replace(/\r?\n/g, "\r\n") + "\r\n"));
  };
  const size = () => ({ cols: Math.max(20, Math.min(240, term.current?.cols || 80)), rows: Math.max(6, Math.min(100, term.current?.rows || 20)) });

  function enqueue(body: { data?: Uint8Array; cols?: number; rows?: number }) {
    const life = lifecycle.current, id = life.id, revision = life.version;
    if (!id) return;
    if (body.data) {
      if (life.writes.reduce((sum, part) => sum + part.length, 0) + body.data.length > 65_536) {
        setAnnouncement("Terminal input is busy. Wait for it to catch up before pasting.");
        return;
      }
      life.writes.push(body.data);
    }
    if (body.cols !== undefined && body.rows !== undefined) life.dimensions = {cols:body.cols, rows:body.rows};
    if (life.writing) return;
    life.writing = true;
    life.queue = (async () => {
      try {
        while (life.version === revision && id === life.id && (life.writes.length || life.dimensions)) {
          const parts: Uint8Array[] = [];
          let bytes = 0;
          while (life.writes.length && bytes + life.writes[0].length <= 8192) {
            const part = life.writes.shift()!;
            parts.push(part);
            bytes += part.length;
          }
          const payload: {data?: string; cols?: number; rows?: number} = life.dimensions || {};
          life.dimensions = null;
          if (bytes) {
            const merged = new Uint8Array(bytes);
            let at = 0;
            for (const part of parts) { merged.set(part, at); at += part.length; }
            payload.data = sendBytes(merged);
          }
          try {
            await api(route + "/" + encodeURIComponent(id), { method: "POST", body: JSON.stringify(payload) });
            if (bytes && life.version === revision) wakeReader.current?.();
          } catch (error) {
            if (life.version !== revision) return;
            if (error instanceof ApiError && [404, 410].includes(error.status)) break;
            if (bytes) setAnnouncement("Some terminal input wasn’t delivered. Try typing again.");
          }
        }
      } finally {
        if (life.version === revision) life.writing = false;
      }
    })();
  }

  function flushInput() {
    const buffer = inputPump.current;
    window.clearTimeout(buffer.timer);
    buffer.timer = undefined;
    if (rerunning.current || resuming.current || !lifecycle.current.id || !buffer.text) return;
    const bytes = new TextEncoder().encode(buffer.text);
    buffer.text = "";
    for (let offset = 0; offset < bytes.length; offset += 8192)
      enqueue({ data: bytes.subarray(offset, offset + 8192) });
  }
  function input(value: string) {
    if (requireRun.current) return;
    // An idle shell is created on demand. Don’t open one just for a control key.
    if (!lifecycle.current.id && !pendingOpen.current && value !== "\r" && (value.startsWith("\u001b") || !Array.from(value).some(character => character >= " " && character !== "\u007f"))) return;

    const buffer = inputPump.current;
    if (new TextEncoder().encode(buffer.text + value).length > 32_768) {
      setAnnouncement("Paste at most 32 KB into the terminal at once.");
      return;
    }
    lastInput.current = performance.now();
    buffer.text += value;
    if (!lifecycle.current.id) {
      if (!pendingOpen.current) {
        pendingOpen.current = true;
        if (!typedAction.current.onInputStart()) {
          pendingOpen.current = false;
          buffer.text = "";
        }
      }
      return;
    }
    if (rerunning.current) return;
    // Batch nearby input without locally echoing passwords or control keys.
    if (/[\r\n\u0003\u0004]/.test(value)) flushInput();
    else buffer.timer ??= window.setTimeout(flushInput, 12);
  }

  function waitForRead(milliseconds: number) {
    return new Promise<void>(resolve => {
      const resume = () => {
        window.clearTimeout(timer);
        if (wakeReader.current === resume) wakeReader.current = null;
        resolve();
      };
      const timer = window.setTimeout(resume, milliseconds);
      wakeReader.current = resume;
    });
  }

  useEffect(() => {
    if (!host.current) return;
    const emulator = new Xterm({
      cursorBlink: true, scrollback: 1500, convertEol: false, allowProposedApi: false,
      fontFamily: "'SFMono-Regular', Consolas, 'Liberation Mono', monospace", fontSize: 13, lineHeight: 1.22,
      theme: { background: "#101219", foreground: "#cbd5e1", cursor: "#bdfb47", selectionBackground: "#36442b" },
    });
    const fit = new FitAddon();
    emulator.loadAddon(fit);
    emulator.open(host.current);
    if (emulator.textarea) emulator.textarea.setAttribute("aria-label", "Interactive terminal input");
    term.current = emulator;
    const update = new ResizeObserver(() => { if (host.current?.clientWidth && host.current?.clientHeight) fit.fit(); });
    update.observe(host.current);
    window.addEventListener("pagehide", persistTerminal);
    fit.fit();
    const saved = loadTerminalRecord(sessionKey);
    if (saved) {
      transcript.current = saved.transcript;
      hasOutput.current = !!saved.transcript.length;
      if (saved.transcript.length) emulator.write(saved.transcript);
      requireRun.current = saved.interrupted;
      programRunning.current = saved.running;
      if (saved.interrupted) setAnnouncement("The previous run stopped before it finished. Use Run to start again.");
      if (saved.sessionId && !saved.interrupted) {
        const life = lifecycle.current;
        life.id = saved.sessionId;
        life.cursor = saved.cursor;
        resuming.current = true;
        setStatus("connecting");
        const controller = new AbortController();
        pollAbort.current = controller;
        void readLoop(life.version, life.id, controller.signal);
      }
    }
    const typed = emulator.onData(input);
    let resizeTimer: number | undefined;
    const resized = emulator.onResize(() => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => enqueue(size()), 160);
    });
    return () => {
      window.clearTimeout(resizeTimer);
      window.removeEventListener("pagehide", persistTerminal);
      persistTerminal();
      update.disconnect();
      typed.dispose();
      resized.dispose();
      startRevision.current++;
      pendingOpen.current = false;
      resuming.current = false;
      pollAbort.current?.abort();
      wakeReader.current?.();
      window.clearTimeout(inputPump.current.timer);
      inputPump.current = {text:""};
      // Unmounting is not the same as closing the terminal. The server
      // retains the sandbox until its own idle/lifetime limit.
      const life = lifecycle.current;
      life.version++;
      life.id = "";
      life.cursor = 0;
      life.queue = Promise.resolve();
      life.writes = [];
      life.dimensions = null;
      life.writing = false;
      term.current = null;
      emulator.dispose();
    };
    // API is stable and callbacks read current session refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, sessionKey]);

  async function readLoop(version: number, id: string, signal: AbortSignal) {
    const life = lifecycle.current;
    let misses = 0;
    while (life.version === version && !signal.aborted) {
      const requested = performance.now();
      let longPoll = false;
      let hadOutput = false;
      try {
        const packet = await api<Packet>(route + "/" + encodeURIComponent(id) + "?cursor=" + life.cursor + "&waitMs=900", { signal });
        if (life.version !== version || signal.aborted) break;
        if (packet.reset) setAnnouncement("Some earlier output was too large to display.");
        if (packet.data) { hadOutput = true; writeOutput(dataToBytes(packet.data)); }
        const cursorChanged = life.cursor !== packet.cursor;
        const runningChanged = typeof packet.running === "boolean" && packet.running !== programRunning.current;
        life.cursor = packet.cursor;
        longPoll = packet.longPoll === true;
        if (typeof packet.running === "boolean") programRunning.current = packet.running;
        if (cursorChanged || runningChanged) persistSoon();
        if (misses) setAnnouncement("");
        misses = 0;
        if (packet.closed) {
          life.id = "";
          resuming.current = false;
          pendingOpen.current = false;
          setApplying(false);
          setStatus("idle");
          requireRun.current = !!packet.interrupted && packet.reason !== "exit";
          programRunning.current = false;
          if (packet.reason === "output") setAnnouncement("This run reached the output limit. Use Run to start again.");
          else if (requireRun.current) setAnnouncement("This run ended before it finished. Use Run to start again.");
          else if (packet.reason === "error") setAnnouncement("The terminal stopped unexpectedly. You can use Run again.");
          else setAnnouncement("");
          persistTerminal();
          // Keystrokes buffered during a confirmed idle restore may wake a
          // normal shell, but program input is never replayed after interruption.
          if (requireRun.current) inputPump.current.text = "";
          else if (inputPump.current.text) pendingOpen.current = typedAction.current.onInputStart();
          break;
        }
        if (resuming.current) {
          resuming.current = false;
          setStatus("live");
          enqueue(size());
          flushInput();
        }
      } catch (error) {
        if (life.version !== version || signal.aborted) break;
        if (error instanceof ApiError && [404, 410].includes(error.status)) {
          resetSession();
          pendingOpen.current = false;
          setApplying(false);
          setStatus("idle");
          requireRun.current = programRunning.current;
          programRunning.current = false;
          setAnnouncement(requireRun.current ? "The connection dropped during this run. Use Run to start again." : "");
          persistTerminal();
          break;
        }
        // A network hiccup doesn’t mean the remote process is gone.
        if (++misses === 3) setAnnouncement("Waiting for the terminal connection. Your session hasn’t been closed.");
      }
      if (life.version !== version || signal.aborted) break;
      if (misses) await waitForRead(Math.min(4000, misses * 900));
      else if (!longPoll) await waitForRead(performance.now() - lastInput.current < 1300 ? 90 : 350);
      else if (!hadOutput && performance.now() - requested < 60) await waitForRead(60);

    }
  }

  async function start({ command, background, ...snapshot }: TerminalStart) {
    if (!term.current || discarded.current) return;
    if (!command && (lifecycle.current.id || requireRun.current)) return;
    if (command) requireRun.current = false;
    const life = lifecycle.current;
    const liveID = life.id;
    const revision = life.version;
    if (command && liveID && rerunSupported.current !== false) {
      flushInput();
      rerunning.current = true;
      setApplying(true);
      setAnnouncement("");
      try {
        await life.queue;
        if (life.version !== revision) return;
        await api(route + "/" + encodeURIComponent(liveID), {
          method: "PUT", body: JSON.stringify({ ...snapshot, ...size(), command }),
        });
        if (life.version !== revision) return;
        rerunSupported.current = true;
        programRunning.current = true;
        persistSoon();
        if (matchMedia("(pointer: fine)").matches) term.current?.focus();
        wakeReader.current?.();
        return;
      } catch (error) {
        if (life.version !== revision) return;
        if (error instanceof ApiError && [405, 501].includes(error.status)) rerunSupported.current = false;
        else if (!(error instanceof ApiError && [404, 410].includes(error.status))) {
          const message = error instanceof Error ? error.message : "Could not run this file.";
          setAnnouncement(message);
          return;
        }
      } finally {
        if (life.version === revision) {
          rerunning.current = false;
          setApplying(false);
          flushInput();
        }
      }
    }
    const { version, released } = resetSession(!command);
    pendingOpen.current = true;
    setApplying(false);
    setStatus("connecting"); setAnnouncement("");
    try {
      await released;
      if (life.version !== version) return;
      const body = { ...snapshot, ...size() };
      type OpenResponse = { id: string; ran?: boolean };
      const options = (payload: typeof body & { command?: string }) => ({ method: "POST", body: JSON.stringify(payload) });
      let opened: OpenResponse;
      try {
        opened = await api<OpenResponse>(route, options(command ? {...body, command} : body));
      } catch (error) {
        // During rollout only, the old API rejects the new optional field.
        if (!(command && error instanceof ApiError && error.status === 400 && error.message.includes("Invalid playground workspace or terminal size"))) throw error;
        if (life.version !== version) return;
        opened = await api<OpenResponse>(route, options(body));
      }
      const { id, ran } = opened;
      if (life.version !== version) { await release(id); return; }
      if (!id) throw new Error("Could not open the terminal.");
      life.id = id;
      programRunning.current = !!command;
      if (hasOutput.current) writeOutput(encoder.encode("\r\n"));
      persistTerminal();
      pendingOpen.current = false;
      setStatus("live");
      enqueue(size());
      if (command && !ran) {
        inputPump.current.text = command + "\r" + inputPump.current.text;
      }
      flushInput();
      if (!background && matchMedia("(pointer: fine)").matches) term.current?.focus();
      const controller = new AbortController();
      pollAbort.current = controller;
      void readLoop(version, id, controller.signal);
    } catch (error) {
      if (life.version !== version) return;
      pendingOpen.current = false;
      inputPump.current.text = "";
      setStatus("idle");
      setAnnouncement(error instanceof Error ? error.message : "Could not open the terminal. Try Run again.");
    }
  }

  function requestStart(snapshot: TerminalStart) {
    const sequence = ++startRevision.current;
    startQueue.current = startQueue.current.catch(() => {}).then(() => {
      if (sequence === startRevision.current) return start(snapshot);
    });
  }
  useImperativeHandle(ref, () => ({
    start: requestStart,
    print,
    close: () => {
      discarded.current = true;
      startRevision.current++;
      resetSession();
      forgetTerminalRecord(sessionKey);
    },
    focus: () => term.current?.focus(),
    interrupt: () => {
      if (!lifecycle.current.id) return;
      input("\u0003");
      if (matchMedia("(pointer: fine)").matches) term.current?.focus();
    },
  }));
  return <section className="gxide-terminal" aria-label="Terminal output">
    {announcement && <div className="gxide-terminal-note" role="status">{announcement}</div>}
    {!announcement && status === "idle" && <div className="gxide-terminal-note">Type a command or choose Run to start the terminal.</div>}
    <div className="gxide-terminal-body">
      <div ref={host} className="gxide-xterm"/>
    </div>
  </section>;
});
