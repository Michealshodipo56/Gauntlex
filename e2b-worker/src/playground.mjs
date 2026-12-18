import { randomUUID } from "node:crypto";

export const terminalLimits = Object.freeze({
  lifetimeMs: 300_000, idleMs: 90_000, retentionMs: 15_000,
  files: 64, dirs: 100, fileBytes: 100_000, workspaceBytes: 200_000,
  inputBytes: 16_384, outputBytes: 128_000, maxProducedBytes: 2_000_000,
  waitMs: 1_200, waiters: 2, reruns: 30, commandBytes: 2_048, tabsPerOwner: 2, bootstrapMs: 4_000,
});

const code = (status, message) => Object.assign(new Error(message), { status, terminal: true });
const workspace = "/home/user/gauntlex-playground";
const sandboxUser = { user: "user", requestTimeoutMs: 8_000 };
const pathPattern = /^[A-Za-z0-9._+@ -]+$/;
const validPath = name => typeof name === "string" && name.length > 0 && name.length <= 120 &&
  name.split("/").every(part => pathPattern.test(part) && part !== "." && part !== ".." && part.trim() === part);

function size(input) {
  if (!Number.isInteger(input.cols) || input.cols < 2 || input.cols > 400 ||
      !Number.isInteger(input.rows) || input.rows < 2 || input.rows > 200) {
    throw code(400, "Invalid terminal dimensions.");
  }
  return { cols: input.cols, rows: input.rows };
}

function snapshot(input) {
  const { files, dirs = [] } = input;
  if (!files || typeof files !== "object" || Array.isArray(files) || !Array.isArray(dirs) || dirs.length > terminalLimits.dirs) {
    throw code(400, "Invalid playground workspace.");
  }
  const entries = Object.entries(files);
  if (entries.length > terminalLimits.files) throw code(400, "Too many workspace files.");
  const folders = new Set();
  const addFolders = path => {
    const parts = path.split("/");
    for (let i = 1; i <= parts.length; i++) {
      const folder = parts.slice(0, i).join("/");
      if (Object.hasOwn(files, folder)) throw code(400, "A file and folder share the same path.");
      folders.add(folder);
    }
  };
  for (const dir of dirs) {
    if (!validPath(dir)) throw code(400, "Invalid workspace folder path.");
    addFolders(dir);
  }
  let bytes = 0;
  for (const [file, data] of entries) {
    if (!validPath(file) || typeof data !== "string" || Buffer.byteLength(data) > terminalLimits.fileBytes) {
      throw code(400, "Invalid workspace file path or content.");
    }
    bytes += Buffer.byteLength(data);
    if (file.includes("/")) addFolders(file.slice(0, file.lastIndexOf("/")));
  }
  if (bytes > terminalLimits.workspaceBytes || folders.size > terminalLimits.dirs) throw code(400, "The workspace is too large.");
  return {entries, folders: [...folders].sort((a, b) => a.split("/").length - b.split("/").length)};
}

export function createPlaygroundTerminal({ sandboxFactory, template, apiKey, capacity = 4 } = {}) {
  const sessions = new Map();

  function wake(session) {
    for (const resolve of session.waiters) resolve();
  }

  function waitForOutput(session, ms) {
    if (session.waiters.size >= terminalLimits.waiters) throw code(429, "Too many waiting terminal reads.");
    return new Promise(resolve => {
      let timer;
      const notify = () => {
        clearTimeout(timer);
        session.waiters.delete(notify);
        resolve();
      };
      timer = setTimeout(notify, ms);
      session.waiters.add(notify);
    });
  }

  function appendOutput(session, chunk) {
    const incoming = Buffer.from(chunk.subarray(Math.max(0, chunk.length - terminalLimits.outputBytes)));
    const keep = terminalLimits.outputBytes - incoming.length;
    session.output = Buffer.concat([session.output.subarray(Math.max(0, session.output.length - keep)), incoming]);
    session.cursor += chunk.length;
    wake(session);
  }

  function close(session, reason = "", retain = true) {
    if (session.closing) return session.closing;
    session.closed = true;
    session.removeAt = Date.now() + terminalLimits.retentionMs;
    if (reason) {
      const end = Buffer.from("\r\n[" + reason + "]\r\n");
      appendOutput(session, end);
    }
    wake(session);
    session.handle?.disconnect().catch(() => {});
    session.releasing = true;
    session.closing = Promise.resolve().then(async () => {
      if (session.sandbox) await session.sandbox.kill({ requestTimeoutMs: 6_000 }).catch(() => {});
    }).finally(() => {
      session.releasing = false;
      if (!retain) sessions.delete(session.id);
    });
    return session.closing;
  }

  const sweep = () => {
    const now = Date.now();
    for (const session of sessions.values()) {
      if (session.closed) {
        if (now >= session.removeAt) sessions.delete(session.id);
      } else if (session.handle && (now >= session.expires || now - session.lastSeen >= terminalLimits.idleMs)) {
        void close(session, "Terminal session expired.");
      }
    }
  };
  const job = setInterval(sweep, 5_000);
  job.unref();

  async function stage(session, root, {entries, folders}) {
    if (folders.length) {
      const paths = folders.map(folder => "'" + root + "/" + folder + "'").join(" ");
      await session.sandbox.commands.run("mkdir -p -- " + paths, { ...sandboxUser, timeoutMs: 5_000 });
    }
    if (entries.length) await session.sandbox.files.write(entries.map(([path, data]) => ({path: root + "/" + path, data})), sandboxUser);
  }

  function acceptOutput(session, chunk) {
    if (session.cursor + chunk.length > terminalLimits.maxProducedBytes) {
      void close(session, "Terminal output limit reached.");
    } else {
      appendOutput(session, chunk);
    }
  }

  async function retirePTY(session, handle) {
    try {
      await session.sandbox.pty.kill(handle.pid, {requestTimeoutMs: 2_500});
    } catch {
      // An already-exited/disconnected PTY is irrelevant after promotion.
      // Its VM is always terminated when this terminal closes or expires.
    } finally {
      await handle.disconnect().catch(() => {});
    }
  }

  async function sendBootstrap(session, pid, bytes) {
    for (let attempt = 0; ; attempt++) {
      try {
        await session.sandbox.pty.sendInput(pid, bytes, {requestTimeoutMs: 3_000});
        return;
      } catch (error) {
        // NotFound from envd explicitly means there was no process to send to.
        // Never replay a command after a timeout or an ambiguous network failure.
        if (attempt !== 0 || error?.name !== "NotFoundError" ||
            !/\b(?:process|pty)\b[^\n]{0,60}\bnot found\b|\bno such (?:process|pty)\b/i.test(error.message)) throw error;
        await new Promise(resolve => setTimeout(resolve, 80));
      }
    }
  }

  async function preparePTY(session, root, dimensions) {
    const nonce = randomUUID().replaceAll("-", "");
    const marker = Buffer.from("\x1egauntlex-ready-" + nonce + "\x1f");
    const candidate = {handle: null, output: Buffer.alloc(0), received: 0, overflow: false, ready: false, exited: false, finish: ""};
    let notify;
    const ready = new Promise(resolve => { notify = resolve; });
    let timeout;
    function finish(message) {
      candidate.exited = true;
      candidate.finish = message;
      notify(false);
      if (session.handle === candidate.handle && !session.closed) void close(session, message);
    }

    try {
      candidate.handle = await session.sandbox.pty.create({
        ...dimensions, ...sandboxUser, cwd: root, timeoutMs: terminalLimits.lifetimeMs,
        envs: { TERM: "xterm-256color", GOCACHE: "/tmp/go-cache", CARGO_TARGET_DIR: "/tmp/cargo-target" },
        onData: chunk => {
          if (session.closed || candidate.exited) return;
          if (candidate.handle && session.handle === candidate.handle) {
            acceptOutput(session, chunk);
            return;
          }
          candidate.received += chunk.length;
          if (candidate.received > terminalLimits.maxProducedBytes) {
            candidate.overflow = true;
            notify(false);
            return;
          }
          // Do not expose an uninitialized login prompt or launcher echo. Keep
          // just the marker suffix across chunks until Bash confirms readiness.
          if (!candidate.ready) {
            const pending = Buffer.concat([candidate.output, chunk]);
            const index = pending.indexOf(marker);
            if (index === -1) {
              candidate.output = Buffer.from(pending.subarray(Math.max(0, pending.length - marker.length + 1)));
              return;
            }
            candidate.ready = true;
            chunk = pending.subarray(index + marker.length);
            candidate.output = Buffer.alloc(0);
            notify(true);
          }
          const incoming = Buffer.from(chunk.subarray(Math.max(0, chunk.length - terminalLimits.outputBytes)));
          const keep = terminalLimits.outputBytes - incoming.length;
          candidate.output = Buffer.concat([candidate.output.subarray(Math.max(0, candidate.output.length - keep)), incoming]);
        },
      });
      void candidate.handle.wait().then(() => finish("Shell exited."), () => finish("Terminal session ended."));
      if (session.closed) throw code(410, "The terminal has closed.");

      // E2B's SDK starts Bash with -il and has no command/rcfile option. Exec a
      // clean interactive Bash on the same PTY, using independently chosen
      // static prompt text rather than trusting image login scripts.
      // The raw marker contains controls that cannot appear in the echoed line.
      const bootstrap = "cd -- '" + root + "' && exec env PS1='gauntlex $ ' PS2='> ' HISTFILE=/dev/null " +
        "PROMPT_COMMAND='printf \"\\036gauntlex-ready-" + nonce + "\\037\"; unset PROMPT_COMMAND' /bin/bash --noprofile --norc -i\r";
      await sendBootstrap(session, candidate.handle.pid, Buffer.from(bootstrap));
      const timed = new Promise(resolve => { timeout = setTimeout(() => resolve(false), terminalLimits.bootstrapMs); });
      if (!await Promise.race([ready, timed]) || candidate.exited || candidate.overflow || session.closed) {
        throw code(502, "The replacement shell did not finish starting.");
      }
      return candidate;
    } catch (error) {
      if (candidate.handle) void retirePTY(session, candidate.handle);
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  function activatePTY(session, candidate, previous = null) {
    if (session.closed) {
      void retirePTY(session, candidate.handle);
      throw code(410, "The terminal has closed.");
    }
    session.handle = candidate.handle;
    if (previous && session.cursor) acceptOutput(session, Buffer.from("\r\n"));
    if (candidate.output.length && !session.closed) acceptOutput(session, candidate.output);
    candidate.output = Buffer.alloc(0);
    if (candidate.exited) void close(session, candidate.finish);
    if (previous) void retirePTY(session, previous);
  }

  async function open(owner, input) {
    const dimensions = size(input);
    const project = snapshot(input);
    const live = [...sessions.values()].filter(s => !s.closed || s.releasing);
    if (live.filter(s => s.owner === owner).length >= terminalLimits.tabsPerOwner) throw code(409, "Close one of your two terminals before opening another.");
    if (live.length >= capacity || sessions.size >= capacity * 4) throw code(429, "Playground terminal capacity reached. Try again shortly.");
    const started = Date.now();
    const session = {id: randomUUID(), owner, output: Buffer.alloc(0), cursor: 0, closed: false, lastSeen: started,
      expires: started + terminalLimits.lifetimeMs, reruns: 0, waiters: new Set(), inputWindow: started, inputCount: 0, readWindow: started, reads: 0, writing: false };
    sessions.set(session.id, session);
    try {
      session.sandbox = await sandboxFactory(template, {
        apiKey, allowInternetAccess: false, network: { allowPublicTraffic: false }, timeoutMs: terminalLimits.lifetimeMs, requestTimeoutMs: 8_000,
        metadata: {app: "gauntlex", mode: "playground-terminal"},
      });
      await session.sandbox.files.makeDir(workspace, sandboxUser);
      await stage(session, workspace, project);
      activatePTY(session, await preparePTY(session, workspace, dimensions));
      session.lastSeen = Date.now();
      return {id: session.id};
    } catch (error) {
      await close(session, "", false);
      throw error;
    }
  }

  async function restart(session, input) {
    if (session.closed) throw code(410, "The terminal has closed.");
    if (session.restarting || session.writing) throw code(409, "The terminal is busy. Try running again.");
    if (session.reruns >= terminalLimits.reruns) throw code(429, "This terminal has reached its run limit. Open a new terminal.");
    const dimensions = size(input);
    const project = snapshot(input);
    const command = input.command;
    if (typeof command !== "string" || !command.trim() || Buffer.byteLength(command) > terminalLimits.commandBytes || /[\x00-\x1f\x7f-\x9f\u2028\u2029]/u.test(command)) {
      throw code(400, "Provide a single terminal command under 2 KB.");
    }

    session.restarting = true;
    session.lastSeen = Date.now();
    session.reruns += 1;
    let candidate;
    let phase = "snapshot";
    try {
      // mktemp atomically creates a private, fresh directory inside this VM.
      // Never copy files over an older run, where code could have made symlinks.
      const created = await session.sandbox.commands.run("mktemp -d -- /tmp/gauntlex-run.XXXXXXXXXXXX", { ...sandboxUser, timeoutMs: 5_000 });
      const root = created.stdout.trim();
      if (!/^\/tmp\/gauntlex-run\.[A-Za-z0-9]{12}$/.test(root)) throw code(502, "Could not prepare the new run.");
      await stage(session, root, project);
      if (session.closed) throw code(410, "The terminal has closed.");

      const previous = session.handle;
      phase = "shell";
      candidate = await preparePTY(session, root, dimensions);
      if (candidate.exited || session.closed) throw code(410, "The terminal has closed.");
      phase = "command";
      if (candidate.overflow) throw code(502, "The replacement shell produced too much output.");
      await session.sandbox.pty.sendInput(candidate.handle.pid, Buffer.from(command + "\r"), {requestTimeoutMs: 5_000});
      if (session.closed) throw code(410, "The terminal has closed.");
      if (candidate.overflow) throw code(502, "The replacement shell produced too much output.");
      activatePTY(session, candidate, previous);
      session.lastSeen = Date.now();
      return {};
    } catch (error) {
      if (candidate?.handle && candidate.handle !== session.handle) void retirePTY(session, candidate.handle);
      if (session.closed) throw code(410, "The terminal has closed.");
      // Return a stage and a safe next step, not the provider's potentially
      // credential-bearing error text or the learner's command.
      const hint = phase === "snapshot" ? "Could not prepare the files for this run." :
        phase === "shell" ? "The replacement shell did not start." : "The new shell did not accept the Run command.";
      throw code(502, hint + " Your current terminal is still open. Try Run again.");
    } finally {
      session.restarting = false;
    }
  }

  async function operate(input) {
    if (!input || typeof input !== "object" || typeof input.owner !== "string" || !/^[a-f0-9]{64}$/.test(input.owner)) {
      throw code(400, "Invalid terminal owner.");
    }
    sweep();
    if (input.action === "open") return open(input.owner, input);
    const session = sessions.get(input.id);
    if (!session || session.owner !== input.owner || (!session.handle && !session.closed)) throw code(404, "Terminal session not found.");
    if (input.action === "close") {
      await close(session, "", false);
      sessions.delete(session.id);
      return {};
    }
    if (input.action === "restart") return restart(session, input);
    if (input.action === "read") {
      const now = Date.now();
      if (now - session.readWindow >= 1_000) {
        session.readWindow = now;
        session.reads = 0;
      }
      if (++session.reads > 30) throw code(429, "Terminal output is temporarily busy.");
      const cursor = input.cursor ?? 0;
      if (!Number.isSafeInteger(cursor) || cursor < 0 || cursor > session.cursor) throw code(400, "Invalid terminal cursor.");
      const waitMs = input.waitMs ?? 0;
      if (!Number.isInteger(waitMs) || waitMs < 0 || waitMs > terminalLimits.waitMs) throw code(400, "Invalid terminal wait time.");
      if (waitMs > 0 && cursor === session.cursor && !session.closed) await waitForOutput(session, waitMs);
      const first = session.cursor - session.output.length;
      const reset = cursor < first;
      const data = session.output.subarray(Math.max(0, cursor - first));
      return {data: data.toString("base64"), cursor: session.cursor, closed: session.closed, ...(reset ? {reset} : {}), ...(waitMs > 0 ? {longPoll:true} : {})};
    }
    if (input.action !== "write") throw code(400, "Invalid terminal action.");
    if (session.closed) throw code(410, "The terminal has closed.");
    if (session.restarting) throw code(409, "The terminal is restarting.");
    const resized = input.rows !== undefined || input.cols !== undefined ? size(input) : null;
    const encoded = input.data ?? "";
    if (typeof encoded !== "string" || encoded.length > Math.ceil(terminalLimits.inputBytes / 3) * 4 || !/^[A-Za-z0-9+/]*={0,2}$/.test(encoded)) {
      throw code(400, "Invalid terminal input.");
    }
    const bytes = Buffer.from(encoded, "base64");
    if ((!resized && !bytes.length) || bytes.length > terminalLimits.inputBytes || bytes.toString("base64") !== encoded) {
      throw code(400, "Invalid terminal input.");
    }
    const now = Date.now();
    if (now - session.inputWindow >= 1_000) {
      session.inputWindow = now;
      session.inputCount = 0;
    }
    if (session.writing || ++session.inputCount > 35) throw code(429, "Terminal input is temporarily busy.");
    session.writing = true;
    session.lastSeen = now;
    try {
      if (resized) await session.sandbox.pty.resize(session.handle.pid, resized, {requestTimeoutMs: 5_000});
      if (bytes.length) await session.sandbox.pty.sendInput(session.handle.pid, bytes, {requestTimeoutMs: 5_000});
    } finally {
      session.writing = false;
    }
    return {};
  }

  return {operate, teardown: async () => {
    clearInterval(job);
    await Promise.all([...sessions.values()].map(session => close(session, "", false)));
  }};
}
