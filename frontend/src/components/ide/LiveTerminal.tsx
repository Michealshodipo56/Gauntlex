import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Terminal as Xterm } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { CircleStop, RotateCw, TerminalSquare, Trash2 } from "lucide-react";
import "@xterm/xterm/css/xterm.css";
import { getAuthToken } from "../../lib/auth";
import { ApiError, apiFetch } from "../../lib/api";

export interface TerminalStart { files: Record<string, string>; dirs: string[]; command?: string; background?: boolean }
export interface LiveTerminalHandle { start(snapshot: TerminalStart): void; print(text: string): void; focus(): void }
type TerminalState = "idle" | "connecting" | "live" | "ended";
type Packet = { data: string; cursor: number; closed: boolean; reset?: boolean; longPoll?: boolean };
const route = "/api/playground/terminal";
const dataToBytes = (data: string) => Uint8Array.from(atob(data), char => char.charCodeAt(0));
const sendBytes = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

export const LiveTerminal = forwardRef<LiveTerminalHandle, { onReconnect(): void; stale: boolean; signedIn: boolean }>(
function LiveTerminal({ onReconnect, stale, signedIn }, ref) {
  const sessionToken = useRef<string | null>(null);
  const refresh = useRef<Promise<string | null> | null>(null);
  const api = useCallback(async <T,>(path: string, init?: RequestInit) => {
    const token = async () => {
      refresh.current ??= getAuthToken().finally(() => { refresh.current = null; });
      return await refresh.current;
    };
    const current = sessionToken.current || await token();
    sessionToken.current = current;
    try {
      return await apiFetch<T>(path, current, init);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401 && current && !init?.signal?.aborted) {
        const renewed = sessionToken.current && sessionToken.current !== current ? sessionToken.current : await token();
        sessionToken.current = renewed;
        if (renewed && renewed !== current) return apiFetch<T>(path, renewed, init);
      }
      throw error;
    }
  }, []);
  const host = useRef<HTMLDivElement>(null);
  const term = useRef<Xterm | null>(null);
  const lifecycle = useRef({ version: 0, id: "", queue: Promise.resolve(), cursor: 0 });
  const startQueue = useRef(Promise.resolve());
  const startRevision = useRef(0);
  const boot = useRef({snapshot: "", used: false});
  const rerunSupported = useRef<boolean | undefined>(undefined);
  const rerunning = useRef(false);
  const inputPump = useRef<{text: string; timer?: number}>({text: ""});
  const lastInput = useRef(0);
  const wakeReader = useRef<(() => void) | null>(null);
  const [applying, setApplying] = useState(false);
  const [status, setStatus] = useState<TerminalState>("idle");
  const [announcement, setAnnouncement] = useState("");
  const pollAbort = useRef<AbortController | null>(null);

  const release = (id: string) => {
    return id ? api(route + "/" + encodeURIComponent(id), { method: "DELETE", keepalive: true }).catch(() => {}) : Promise.resolve();
  };
  const resetSession = () => {
    pollAbort.current?.abort();
    wakeReader.current?.();
    window.clearTimeout(inputPump.current.timer);
    inputPump.current = {text: ""};
    rerunning.current = false;
    const life = lifecycle.current;
    life.version++;
    const released = release(life.id);
    life.id = "";
    life.queue = Promise.resolve();
    life.cursor = 0;
    return { version: life.version, released };
  };
  const print = (text: string) => { term.current?.writeln("\r\n" + text.replace(/\r?\n/g, "\r\n")); };
  const size = () => ({ cols: Math.max(20, Math.min(240, term.current?.cols || 80)), rows: Math.max(6, Math.min(100, term.current?.rows || 20)) });

  function enqueue(body: { data?: string; cols?: number; rows?: number }) {
    const life = lifecycle.current, id = life.id, revision = life.version;
    if (!id) return;
    life.queue = life.queue.then(async () => {
      if (life.version !== revision || id !== life.id) return;
      try {
        await api(route + "/" + encodeURIComponent(id), { method: "POST", body: JSON.stringify(body) });
        if (body.data && life.version === revision) wakeReader.current?.();
      }
      catch (error) {
        if (life.version !== revision) return;
        if (error instanceof ApiError && [404, 410].includes(error.status)) return;
        setAnnouncement("Input wasn’t delivered. Wait for the terminal to reconnect or restart it.");
      }
    });
  }

  function flushInput() {
    const buffer = inputPump.current;
    window.clearTimeout(buffer.timer);
    buffer.timer = undefined;
    if (rerunning.current || !lifecycle.current.id || !buffer.text) return;
    const bytes = new TextEncoder().encode(buffer.text);
    buffer.text = "";
    for (let offset = 0; offset < bytes.length; offset += 8192)
      enqueue({ data: sendBytes(bytes.subarray(offset, offset + 8192)) });
  }
  function input(value: string) {
    if (!lifecycle.current.id) return;
    const buffer = inputPump.current;
    if (new TextEncoder().encode(buffer.text + value).length > 32_768) {
      setAnnouncement("Paste at most 32 KB into the terminal at once.");
      return;
    }
    boot.current.used = true;
    lastInput.current = performance.now();
    buffer.text += value;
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
    const disconnect = () => {
      const life = lifecycle.current;
      if (life.id && sessionToken.current)
        void apiFetch(route + "/" + encodeURIComponent(life.id), sessionToken.current, { method: "DELETE", keepalive: true }).catch(() => {});
    };
    window.addEventListener("pagehide", disconnect);
    fit.fit();
    const typed = emulator.onData(input);
    let resizeTimer: number | undefined;
    const resized = emulator.onResize(() => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => enqueue(size()), 160);
    });
    return () => {
      window.clearTimeout(resizeTimer);
      window.removeEventListener("pagehide", disconnect);
      update.disconnect();
      typed.dispose();
      resized.dispose();
      startRevision.current++;
      resetSession();
      term.current = null;
      emulator.dispose();
    };
    // API is stable and callbacks read current session refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api]);

  async function readLoop(version: number, id: string, signal: AbortSignal) {
    const life = lifecycle.current;
    let misses = 0;
    while (life.version === version && !signal.aborted) {
      const requested = performance.now();
      let longPoll = false;
      try {
        const packet = await api<Packet>(route + "/" + encodeURIComponent(id) + "?cursor=" + life.cursor + "&waitMs=900", { signal });
        if (life.version !== version || signal.aborted) break;
        if (packet.reset) print("[Earlier output was clipped]");
        if (packet.data) term.current?.write(dataToBytes(packet.data));
        life.cursor = packet.cursor;
        longPoll = packet.longPoll === true;
        if (misses) setAnnouncement("");
        misses = 0;
        if (packet.closed) {
          life.id = "";
          setStatus("ended"); setAnnouncement("Session ended. Reconnect to continue.");
          print("[Session ended]");
          break;
        }
      } catch (error) {
        if (life.version !== version || signal.aborted) break;
        if ((error instanceof ApiError && [404, 410].includes(error.status)) || ++misses >= 4) {
          resetSession();
          setStatus("ended"); setAnnouncement("Terminal disconnected or expired. Reconnect to continue.");
          print("[Terminal disconnected]");
          break;
        }
        setAnnouncement("Reconnecting to the terminal…");
      }
      if (life.version !== version || signal.aborted) break;
      if (misses) await waitForRead(1200);
      else if (!longPoll) await waitForRead(performance.now() - lastInput.current < 1300 ? 90 : 350);
      else if (performance.now() - requested < 60) await waitForRead(60);

    }
  }

  async function start({ command, background, ...snapshot }: TerminalStart) {
    if (!term.current) return;
    const signature = JSON.stringify(snapshot);
    const life = lifecycle.current;
    const liveID = life.id;
    const revision = life.version;
    if (command && life.id && !boot.current.used && boot.current.snapshot === signature) {
      input(command + "\r");
      if (matchMedia("(pointer: fine)").matches) term.current?.focus();
      return;
    }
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
    const { version, released } = resetSession();
    setApplying(false);
    setStatus("connecting"); setAnnouncement("");
    term.current?.reset();
    print("Starting an isolated Linux terminal…");
    try {
      await released;
      if (life.version !== version) return;
      const { id } = await api<{ id: string }>(route, { method: "POST", body: JSON.stringify({ ...snapshot, ...size() }) });
      if (life.version !== version) { await release(id); return; }
      if (!id) throw new Error("The terminal returned no session ID.");
      life.id = id;
      boot.current = {snapshot: signature, used: false};
      setStatus("live");
      print("Connected. Ctrl+C interrupts the current program.");
      enqueue(size());
      if (command) input(command + "\r");
      // Do not focus the touch keyboard until the user taps the terminal.
      if (!background && matchMedia("(pointer: fine)").matches) term.current?.focus();
      const controller = new AbortController();
      pollAbort.current = controller;
      void readLoop(version, id, controller.signal);
    } catch (error) {
      if (life.version !== version) return;
      setStatus("ended");
      const message = error instanceof ApiError && [404, 405].includes(error.status)
        ? "Live terminal isn’t installed on this server yet. Use Run once in the meantime."
        : error instanceof Error ? error.message : "Could not connect to the terminal.";
      setAnnouncement(message); print("[Terminal unavailable]");
    }
  }

  function requestStart(snapshot: TerminalStart) {
    const sequence = ++startRevision.current;
    startQueue.current = startQueue.current.catch(() => {}).then(() => {
      if (sequence === startRevision.current) return start(snapshot);
    });
  }
  useImperativeHandle(ref, () => ({ start: requestStart, print: text => { setStatus(state => state === "idle" ? "ended" : state); print(text); }, focus: () => term.current?.focus() }));
  return <section className="gxide-terminal" aria-label="Terminal">
    <header className="gxide-panelbar">
      <span className="gxide-paneltitle"><TerminalSquare size={15}/> Terminal</span>
      <span className={`gxide-terminal-state ${status}`} aria-live="polite">{status === "live" ? applying ? "Preparing run…" : "Connected" : status === "connecting" ? "Connecting…" : status === "ended" ? "Closed" : "Not connected"}</span>
      <div className="gxide-spacer"/>
      {status === "live" && <button type="button" className="gxide-action" onClick={() => input("\u0003")} title="Interrupt the running program">Ctrl+C</button>}
      <button type="button" className="gxide-icon" aria-label="Clear terminal screen" title="Clear screen" onClick={() => term.current?.clear()}><Trash2 size={14}/></button>
      {status === "live" || status === "connecting"
        ? <button type="button" className="gxide-icon" aria-label="Close terminal session" title="Close terminal session" onClick={() => { startRevision.current++; resetSession(); setApplying(false); setStatus("ended"); setAnnouncement(""); print("[Session closed]"); }}><CircleStop size={15}/></button>
        : signedIn && status === "ended" && <button type="button" className="gxide-action" onClick={onReconnect}><RotateCw size={14}/> Reconnect</button>}
    </header>
    {announcement && <div className="gxide-terminal-note" role="status">{announcement}</div>}
    {status === "live" && stale && <div className="gxide-terminal-note">Editor changes are saved here. Run updates the open terminal with the latest files.</div>}
    <div className="gxide-terminal-body">
      <div ref={host} className="gxide-xterm"/>
      {status === "idle" && <div className="gxide-terminal-empty"><TerminalSquare size={22}/><span>{signedIn ? "Preparing your terminal…" : "Sign in to run a program or use the terminal."}</span></div>}
    </div>
  </section>;
});
