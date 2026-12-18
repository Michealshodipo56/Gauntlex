import { randomUUID } from "node:crypto";

export const terminalLimits = Object.freeze({
  lifetimeMs: 300_000, idleMs: 90_000, retentionMs: 15_000,
  files: 64, dirs: 100, fileBytes: 100_000, workspaceBytes: 200_000,
  inputBytes: 16_384, outputBytes: 128_000, maxProducedBytes: 2_000_000,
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

  function close(session, reason = "", retain = true) {
    if (session.closing) return session.closing;
    session.closed = true;
    session.removeAt = Date.now() + terminalLimits.retentionMs;
    if (reason) {
      const end = Buffer.from("\r\n[" + reason + "]\r\n");
      const tail = Buffer.concat([session.output, end]);
      session.output = tail.subarray(Math.max(0, tail.length - terminalLimits.outputBytes));
      session.cursor += end.length;
    }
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

  async function open(owner, input) {
    const dimensions = size(input);
    const {entries, folders} = snapshot(input);
    const live = [...sessions.values()].filter(s => !s.closed || s.releasing);
    if (live.some(s => s.owner === owner)) throw code(409, "Close your current terminal before opening another.");
    if (live.length >= capacity || sessions.size >= capacity * 4) throw code(429, "Playground terminal capacity reached. Try again shortly.");
    const started = Date.now();
    const session = {id: randomUUID(), owner, output: Buffer.alloc(0), cursor: 0, closed: false, lastSeen: started,
      expires: started + terminalLimits.lifetimeMs, inputWindow: started, inputCount: 0, readWindow: started, reads: 0, writing: false };
    sessions.set(session.id, session);
    try {
      session.sandbox = await sandboxFactory(template, {
        apiKey, allowInternetAccess: false, network: { allowPublicTraffic: false }, timeoutMs: terminalLimits.lifetimeMs, requestTimeoutMs: 8_000,
        metadata: {app: "gauntlex", mode: "playground-terminal"},
      });
      await session.sandbox.files.makeDir(workspace, sandboxUser);
      // Create a validated, quoted directory list in one sandbox-only request.
      if (folders.length) {
        const paths = folders.map(folder => "'" + workspace + "/" + folder + "'").join(" ");
        await session.sandbox.commands.run("mkdir -p -- " + paths, { ...sandboxUser, timeoutMs: 5_000 });
      }
      if (entries.length) await session.sandbox.files.write(entries.map(([path, data]) => ({path: workspace + "/" + path, data})), sandboxUser);
      session.handle = await session.sandbox.pty.create({
        ...dimensions, ...sandboxUser, cwd: workspace, timeoutMs: terminalLimits.lifetimeMs,
        envs: { TERM: "xterm-256color", GOCACHE: "/tmp/go-cache", CARGO_TARGET_DIR: "/tmp/cargo-target" },
        onData: chunk => {
          if (session.closed) return;
          if (session.cursor + chunk.length > terminalLimits.maxProducedBytes) {
            void close(session, "Terminal output limit reached.");
            return;
          }
          const incoming = Buffer.from(chunk.subarray(Math.max(0, chunk.length - terminalLimits.outputBytes)));
          const keep = terminalLimits.outputBytes - incoming.length;
          session.output = Buffer.concat([session.output.subarray(Math.max(0, session.output.length - keep)), incoming]);
          session.cursor += chunk.length;
        },
      });
      if (session.closed) {
        await session.handle.disconnect().catch(() => {});
        throw code(502, "The terminal closed while starting.");
      }
      void session.handle.wait().then(() => close(session, "Shell exited."), () => close(session, "Terminal session ended."));
      session.lastSeen = Date.now();
      return {id: session.id};
    } catch (error) {
      await close(session, "", false);
      throw error;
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
    if (input.action === "read") {
      const now = Date.now();
      if (now - session.readWindow >= 1_000) {
        session.readWindow = now;
        session.reads = 0;
      }
      if (++session.reads > 30) throw code(429, "Terminal output is temporarily busy.");
      const cursor = input.cursor ?? 0;
      if (!Number.isSafeInteger(cursor) || cursor < 0 || cursor > session.cursor) throw code(400, "Invalid terminal cursor.");
      const first = session.cursor - session.output.length;
      const reset = cursor < first;
      const data = session.output.subarray(Math.max(0, cursor - first));
      return {data: data.toString("base64"), cursor: session.cursor, closed: session.closed, ...(reset ? {reset} : {})};
    }
    if (input.action !== "write") throw code(400, "Invalid terminal action.");
    if (session.closed) throw code(410, "The terminal has closed.");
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
