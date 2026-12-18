import { randomUUID } from "node:crypto";

export const terminalLimits = Object.freeze({
  lifetimeMs: 300_000, idleMs: 90_000, retentionMs: 15_000,
  files: 64, dirs: 100, fileBytes: 100_000, workspaceBytes: 200_000,
  inputBytes: 16_384, outputBytes: 128_000, maxProducedBytes: 2_000_000,
  waitMs: 1_200, waiters: 2, reruns: 30, commandBytes: 2_048, tabsPerOwner: 2, bootstrapMs: 4_000,
});

export const guestTerminalLimits = Object.freeze({
  ...terminalLimits,
  lifetimeMs: 120_000, idleMs: 35_000, files: 24, dirs: 35,
  fileBytes: 40_000, workspaceBytes: 64_000, outputBytes: 32_000,
  maxProducedBytes: 256_000, tabsPerOwner: 1, reruns: 6,
});
const guestStartWindowMs = 600_000;
const guestStartsPerWindow = 16;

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

function snapshot(input, limits = terminalLimits) {
  const { files, dirs = [] } = input;
  if (!files || typeof files !== "object" || Array.isArray(files) || !Array.isArray(dirs) || dirs.length > limits.dirs) {
    throw code(400, "Invalid playground workspace.");
  }
  const entries = Object.entries(files);
  if (entries.length > limits.files) throw code(400, "Too many workspace files.");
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
    if (!validPath(file) || typeof data !== "string" || Buffer.byteLength(data) > limits.fileBytes) {
      throw code(400, "Invalid workspace file path or content.");
    }
    bytes += Buffer.byteLength(data);
    if (file.includes("/")) addFolders(file.slice(0, file.lastIndexOf("/")));
  }
  if (bytes > limits.workspaceBytes || folders.size > limits.dirs) throw code(400, "The workspace is too large.");
  return {entries, folders: [...folders].sort((a, b) => a.split("/").length - b.split("/").length)};
}

function runCommand(value, required = false) {
  if (value === undefined && !required) return null;
  if (typeof value !== "string" || !value.trim() || Buffer.byteLength(value) > terminalLimits.commandBytes || /[\x00-\x1f\x7f-\x9f\u2028\u2029]/u.test(value)) {
    throw code(400, "Provide a single terminal command under 2 KB.");
  }
  return value;
}

export function createPlaygroundTerminal({ sandboxFactory, template, apiKey, capacity = 4, now = Date.now } = {}) {
  const sessions = new Map();
  // Guests can never exhaust the signed-in terminal pool.
  const guestCapacity = Math.max(0, Math.min(1, capacity - 1));
  let guestStarts = [];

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
    const incoming = Buffer.from(chunk.subarray(Math.max(0, chunk.length - session.limits.outputBytes)));
    const keep = session.limits.outputBytes - incoming.length;
    session.output = Buffer.concat([session.output.subarray(Math.max(0, session.output.length - keep)), incoming]);
    session.cursor += chunk.length;
    wake(session);
  }

  function close(session, reason = "", retain = true) {
    if (session.closing) return session.closing;
    session.closed = true;
    session.removeAt = now() + terminalLimits.retentionMs;
    session.closeReason = reason;
    session.interrupted = !!session.running && ["expired", "output", "error"].includes(reason);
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
    const current = now();
    for (const session of sessions.values()) {
      if (session.closed) {
        if (current >= session.removeAt) sessions.delete(session.id);
      } else if (session.handle && current >= session.expires) {
        void close(session, "expired");
      } else if (session.handle && !session.restarting && !session.running && current - session.lastSeen >= session.limits.idleMs) {
        void close(session, "idle");
      }
    }
  };
  const job = setInterval(sweep, 5_000);
  job.unref();

  async function stage(session, root, {entries, folders}, command) {
    if (folders.length) {
      const paths = folders.map(folder => "'" + root + "/" + folder + "'").join(" ");
      await session.sandbox.commands.run("mkdir -p -- " + paths, { ...sandboxUser, timeoutMs: 5_000 });
    }
    const upload = entries.map(([path, data]) => ({path: root + "/" + path, data}));
    const script = command === null ? null : "/tmp/.gauntlex-command-" + randomUUID();
    if (script) upload.push({path: script, data: "command rm -f -- '" + script + "'\n" + command + "\n"});
    if (upload.length) await session.sandbox.files.write(upload, sandboxUser);
    return script;
  }

  function acceptOutput(session, chunk) {
    if (session.cursor + chunk.length > session.limits.maxProducedBytes) {
      void close(session, "output");
    } else {
      if (chunk.length) session.lastSeen = now();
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

  async function preparePTY(session, root, dimensions, script) {
    const nonce = randomUUID().replaceAll("-", "");
    const marker = Buffer.from("\x1egauntlex-ready-" + nonce + "\x1f");
    const completion = Buffer.from("\x1egauntlex-completed-" + nonce + "\x1f");
    const candidate = {handle: null, output: Buffer.alloc(0), received: 0, overflow: false, ready: false, running: !!script, controlTail: Buffer.alloc(0), exited: false, finish: ""};
    let notify;
    const ready = new Promise(resolve => { notify = resolve; });
    let timeout;
    function finish(reason) {
      candidate.exited = true;
      candidate.finish = now() >= session.expires ? "expired" : reason;
      notify(false);
      if (session.handle === candidate.handle && !session.closed) void close(session, candidate.finish);
    }

    function filterCompletion(chunk, active) {
      if (!candidate.running) return chunk;
      if (!Buffer.isBuffer(chunk)) chunk = Buffer.from(chunk);
      const data = candidate.controlTail.length ? Buffer.concat([candidate.controlTail, chunk]) : chunk;
      const index = data.indexOf(completion);
      if (index !== -1) {
        candidate.controlTail = Buffer.alloc(0);
        candidate.running = false;
        if (active) {
          session.running = false;
          session.lastSeen = now();
        }
        return Buffer.concat([data.subarray(0,index), data.subarray(index + completion.length)]);
      }
      // Hold only a possible split marker suffix, not ordinary program output.
      let suffix = Math.min(data.length, completion.length - 1);
      while (suffix && !data.subarray(data.length - suffix).equals(completion.subarray(0,suffix))) suffix--;
      candidate.controlTail = Buffer.from(data.subarray(data.length - suffix));
      return data.subarray(0,data.length - suffix);
    }

    try {
      candidate.handle = await session.sandbox.pty.create({
        ...dimensions, ...sandboxUser, cwd: root, timeoutMs: session.limits.lifetimeMs,
        envs: { TERM: "xterm-256color", GOCACHE: "/tmp/go-cache", CARGO_TARGET_DIR: "/tmp/cargo-target" },
        onData: chunk => {
          if (session.closed || candidate.exited) return;
          const active = candidate.handle && session.handle === candidate.handle;
          if (active) {
            const visible = filterCompletion(chunk, true);
            if (visible.length) acceptOutput(session, visible);
            return;
          }
          candidate.received += chunk.length;
          if (candidate.received > session.limits.maxProducedBytes) {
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
          chunk = filterCompletion(chunk, false);
          const incoming = Buffer.from(chunk.subarray(Math.max(0, chunk.length - session.limits.outputBytes)));
          const keep = session.limits.outputBytes - incoming.length;
          candidate.output = Buffer.concat([candidate.output.subarray(Math.max(0, candidate.output.length - keep)), incoming]);
        },
      });
      void candidate.handle.wait().then(() => finish("exit"), error => finish(error?.name === "CommandExitError" ? "exit" : "error"));
      if (session.closed) throw code(410, "The terminal has closed.");

      // E2B's SDK starts Bash with -il and has no command/rcfile option. Exec a
      // clean interactive Bash on the same PTY, using independently chosen
      // static prompt text rather than trusting image login scripts.
      // The raw marker contains controls that cannot appear in the echoed line.
      // PROMPT_COMMAND runs before Bash renders its first prompt. Source Run
      // from a separate sandbox-local file instead of typing it into the PTY:
      // only real program output and subsequent input reach the terminal.
      const beforePrompt = "printf \"\\036gauntlex-ready-" + nonce + "\\037\"; unset PROMPT_COMMAND" +
        (script ? '; builtin source "' + script + '"; printf "\\036gauntlex-completed-' + nonce + '\\037"' : "");
      const bootstrap = "cd -- '" + root + "' && exec env -u SHELLOPTS -u BASH_XTRACEFD PS1='gauntlex $ ' PS2='> ' HISTFILE=/dev/null " +
        "PROMPT_COMMAND='" + beforePrompt + "' /bin/bash --noprofile --norc -i\r";
      await sendBootstrap(session, candidate.handle.pid, Buffer.from(bootstrap));
      const timed = new Promise(resolve => { timeout = setTimeout(() => resolve(false), terminalLimits.bootstrapMs); });
      if (!await Promise.race([ready, timed]) || (!script && candidate.exited) || candidate.overflow || session.closed) {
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
    session.running = candidate.running;
    if (previous && session.cursor && session.output.at(-1) !== 10) appendOutput(session, Buffer.from("\r\n"));
    if (candidate.output.length && !session.closed) acceptOutput(session, candidate.output);
    candidate.output = Buffer.alloc(0);
    if (candidate.exited) void close(session, candidate.finish);
    if (previous) void retirePTY(session, previous);
  }

  async function open(owner, input, guest) {
    const limits = guest ? guestTerminalLimits : terminalLimits;
    const dimensions = size(input);
    const project = snapshot(input, limits);
    const command = runCommand(input.command);
    const live = [...sessions.values()].filter(s => !s.closed || s.releasing);
    const started = now();
    if (live.filter(s => s.owner === owner && s.guest === guest).length >= limits.tabsPerOwner) {
      throw code(409, guest ? "Close your guest terminal before opening another." : "Close one of your two terminals before opening another.");
    }
    if (live.length >= capacity || [...sessions.values()].filter(s => s.guest === guest).length >= (guest ? 4 : capacity * 4)) throw code(429, "Playground terminal capacity reached. Try again shortly.");
    if (guest) {
      guestStarts = guestStarts.filter(at => started - at < guestStartWindowMs);
      if (live.filter(s => s.guest).length >= guestCapacity || guestStarts.length >= guestStartsPerWindow) {
        throw code(429, "Guest terminal capacity reached. Try again shortly or sign in.");
      }
      guestStarts.push(started);
    }
    const session = {id: randomUUID(), owner, guest, limits, output: Buffer.alloc(0), cursor: 0, closed: false, lastSeen: started,
      expires: started + limits.lifetimeMs, reruns: 0, waiters: new Set(), inputWindow: started, inputCount: 0, readWindow: started, reads: 0, writing: false };
    sessions.set(session.id, session);
    try {
      session.sandbox = await sandboxFactory(template, {
        apiKey, allowInternetAccess: false, network: { allowPublicTraffic: false }, timeoutMs: limits.lifetimeMs, requestTimeoutMs: 8_000,
        metadata: {app: "gauntlex", mode: guest ? "playground-guest-terminal" : "playground-terminal"},
      });
      await session.sandbox.files.makeDir(workspace, sandboxUser);
      const script = await stage(session, workspace, project, command);
      activatePTY(session, await preparePTY(session, workspace, dimensions, script));
      session.lastSeen = now();
      return {id: session.id, ...(script ? {ran:true} : {})};
    } catch (error) {
      await close(session, "", false);
      throw error;
    }
  }

  async function restart(session, input) {
    if (session.closed) throw code(410, "The terminal has closed.");
    if (session.restarting || session.writing) throw code(409, "The terminal is busy. Try running again.");
    if (session.reruns >= session.limits.reruns) throw code(429, "This terminal has reached its run limit. Open a new terminal.");
    const dimensions = size(input);
    const project = snapshot(input, session.limits);
    const command = runCommand(input.command, true);
    session.restarting = true;
    session.lastSeen = now();
    session.reruns += 1;
    let candidate;
    let phase = "snapshot";
    try {
      // mktemp atomically creates a private, fresh directory inside this VM.
      // Never copy files over an older run, where code could have made symlinks.
      const created = await session.sandbox.commands.run("mktemp -d -- /tmp/gauntlex-run.XXXXXXXXXXXX", { ...sandboxUser, timeoutMs: 5_000 });
      const root = created.stdout.trim();
      if (!/^\/tmp\/gauntlex-run\.[A-Za-z0-9]{12}$/.test(root)) throw code(502, "Could not prepare the new run.");
      const script = await stage(session, root, project, command);
      if (session.closed) throw code(410, "The terminal has closed.");

      const previous = session.handle;
      phase = "shell";
      candidate = await preparePTY(session, root, dimensions, script);
      if (session.closed) throw code(410, "The terminal has closed.");
      activatePTY(session, candidate, previous);
      session.lastSeen = now();
      return {};
    } catch (error) {
      if (candidate?.handle && candidate.handle !== session.handle) void retirePTY(session, candidate.handle);
      if (session.closed) throw code(410, "The terminal has closed.");
      // Return a stage and a safe next step, not the provider's potentially
      // credential-bearing error text or the learner's command.
      const hint = phase === "snapshot" ? "Could not prepare the files for this run." :
        "The replacement shell did not start.";
      throw code(502, hint + " Your current terminal is still open. Try Run again.");
    } finally {
      session.restarting = false;
    }
  }

  async function operate(input, guest = false) {
    if (!input || typeof input !== "object" || typeof input.owner !== "string" || !/^[a-f0-9]{64}$/.test(input.owner)) {
      throw code(400, "Invalid terminal owner.");
    }
    sweep();
    if (input.action === "open") return open(input.owner, input, guest);
    const session = sessions.get(input.id);
    if (!session || session.owner !== input.owner || session.guest !== guest || (!session.handle && !session.closed)) throw code(404, "Terminal session not found.");
    if (input.action === "close") {
      await close(session, "", false);
      sessions.delete(session.id);
      return {};
    }
    if (input.action === "restart") return restart(session, input);
    if (input.action === "read") {
      const current = now();
      if (current - session.readWindow >= 1_000) {
        session.readWindow = current;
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
      return {data: data.toString("base64"), cursor: session.cursor, closed: session.closed, running: !session.closed && !!session.running, ...(session.closeReason ? {reason:session.closeReason} : {}), ...(session.interrupted ? {interrupted:true} : {}), ...(reset ? {reset} : {}), ...(waitMs > 0 ? {longPoll:true} : {})};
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
    const current = now();
    if (current - session.inputWindow >= 1_000) {
      session.inputWindow = current;
      session.inputCount = 0;
    }
    if (session.writing || ++session.inputCount > 35) throw code(429, "Terminal input is temporarily busy.");
    session.writing = true;
    if (bytes.length) session.lastSeen = current;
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
