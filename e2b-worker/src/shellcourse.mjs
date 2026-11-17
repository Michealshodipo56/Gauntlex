import { CommandExitError, TimeoutError } from "e2b";

// The Shell course needs more than "run one program": its tasks create scripts,
// directories, permissions and processes. Two modes run in a disposable E2B
// microVM with no internet access:
//
//   test     formal evaluation. The learner's deliverables and the server-owned
//            checks are written to the sandbox, the checks are moved to a
//            root-only directory, and the harness runs as root. It runs every
//            learner command as the unprivileged sandbox user with privileges
//            dropped, so learner code can neither read nor tamper with the
//            checks. If that isolation cannot be established the run fails
//            closed: it is never evaluated in place.
//   session  one terminal command against the learner's workspace snapshot. The
//            sandbox is rebuilt for every command, so only the filesystem and
//            the working directory persist, not shell variables or processes.

export const shellLimits = Object.freeze({
  maxEntries: 100,
  maxFileBytes: 100_000,
  maxRequestBytes: 400_000,
  maxCommandBytes: 4_000,
  maxSnapshotBytes: 400_000,
  testSandboxTimeoutMs: 90_000,
  testCommandTimeoutMs: 40_000,
  sessionSandboxTimeoutMs: 60_000,
  sessionCommandSeconds: 12,
});

const WORKSPACE = "/home/user/workspace";
const STAGING = "/home/user/gx";
const MODE = /^[0-7]{3,4}$/;

export function validShellPath(name) {
  if (typeof name !== "string" || name.length === 0 || name.length > 160) return false;
  if (name.includes("\0") || name.includes("\\") || name.includes("\n") || name.startsWith("/")) return false;
  return !name.split("/").some((part) => part === "" || part === "." || part === "..");
}

export function validateShellCourse(input) {
  if (input.mode === "test") {
    if (!input.files || typeof input.files !== "object" || Array.isArray(input.files)) throw new Error("files must be an object");
    const entries = Object.entries(input.files);
    if (entries.length === 0 || entries.length > shellLimits.maxEntries) throw new Error(`submission must contain 1-${shellLimits.maxEntries} files`);
    let total = 0;
    for (const [name, content] of entries) {
      if (!validShellPath(name)) throw new Error("invalid source file path");
      if (typeof content !== "string") throw new Error("source file content must be text");
      const bytes = Buffer.byteLength(content);
      if (bytes > shellLimits.maxFileBytes) throw new Error("source file is too large");
      total += bytes;
    }
    if (total > shellLimits.maxRequestBytes) throw new Error("submission is too large");
    const roots = new Set(entries.map(([name]) => name.split("/")[0]));
    if (![...roots].every((root) => root === "learner" || root === "tests")) throw new Error("invalid source file path");
    if (!input.files["tests/run.sh"]) throw new Error("submission is missing the server-owned checks");
    const modes = input.modes ?? {};
    if (typeof modes !== "object" || Array.isArray(modes)) throw new Error("invalid file mode");
    for (const [name, mode] of Object.entries(modes)) {
      if (!validShellPath(name) || typeof mode !== "string" || !MODE.test(mode)) throw new Error("invalid file mode");
    }
    const dirs = input.dirs ?? [];
    if (!Array.isArray(dirs) || dirs.length > shellLimits.maxEntries || dirs.some((dir) => !validShellPath(dir))) throw new Error("invalid directory path");
    return { kind: "test", entries, modes, dirs };
  }
  if (input.mode === "session") {
    if (typeof input.command !== "string" || input.command.length === 0 || Buffer.byteLength(input.command) > shellLimits.maxCommandBytes || input.command.includes("\0")) {
      throw new Error("command must be 1-4000 characters");
    }
    const workspace = input.workspace;
    if (!workspace || typeof workspace !== "object" || !Array.isArray(workspace.entries)) throw new Error("workspace is required");
    if (workspace.entries.length > shellLimits.maxEntries) throw new Error("workspace has too many entries");
    const cwd = input.cwd ?? "";
    if (typeof cwd !== "string" || (cwd !== "" && cwd !== "." && !validShellPath(cwd))) throw new Error("invalid working directory");
    const seen = new Set();
    let total = 0;
    for (const entry of workspace.entries) {
      if (!entry || typeof entry !== "object" || !validShellPath(entry.path) || seen.has(entry.path)) throw new Error("invalid workspace path");
      seen.add(entry.path);
      if (!["file", "dir", "symlink"].includes(entry.type)) throw new Error("invalid workspace entry type");
      if (entry.mode !== undefined && entry.mode !== "" && (typeof entry.mode !== "string" || !MODE.test(entry.mode))) throw new Error("invalid file mode");
      if (entry.encoding !== undefined && entry.encoding !== "" && entry.encoding !== "base64") throw new Error("invalid file encoding");
      if (entry.content !== undefined && typeof entry.content !== "string") throw new Error("workspace file content must be text");
      const length = (entry.content ?? "").length;
      if (length > Math.floor((shellLimits.maxFileBytes * 4) / 3) + 4) throw new Error("workspace file is too large");
      total += length;
    }
    if (total > shellLimits.maxRequestBytes) throw new Error("workspace is too large");
    return { kind: "session", workspace, cwd: cwd === "." ? "" : cwd, command: input.command };
  }
  throw new Error("mode must be test or session");
}

// A Shell-specific failure (for example the isolation could not be set up) is
// reported to the caller without marking the whole execution provider unready.
const shellFailure = (message, publicMessage) => Object.assign(new Error(message), { status: 502, shell: true, publicMessage });

const nul = (...parts) => parts.map((part) => `${part}\0`).join("");

function toData(entry) {
  if (entry.omitted) return "";
  const content = entry.content ?? "";
  if (entry.encoding === "base64") {
    const bytes = Buffer.from(content, "base64");
    return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  }
  return content;
}

async function runShell(sandbox, command, options) {
  try {
    return await sandbox.commands.run(command, options);
  } catch (error) {
    if (error instanceof CommandExitError) return error;
    throw error;
  }
}

function isTimeout(error) {
  return error instanceof TimeoutError || error?.name === "TimeoutError";
}

// The privileged part of a formal run: stage the files, move the checks out of
// the learner's reach and start the harness as root.
const stageScript = `set -eu
cd ${STAGING}
while IFS= read -r -d '' dir; do mkdir -p -- "learner/$dir"; done < /tmp/gx-dirs
while IFS= read -r -d '' mode && IFS= read -r -d '' path; do chmod "$mode" -- "$path"; done < /tmp/gx-modes
sudo -n mkdir -p /opt/gx
sudo -n rm -rf /opt/gx/tests
sudo -n mv tests /opt/gx/tests
sudo -n chown -R root:root /opt/gx/tests
sudo -n chmod -R go-rwx /opt/gx/tests
`;

export async function runShellTest(sandbox, request, { commandTimeoutMs = shellLimits.testCommandTimeoutMs, truncate, started }) {
  const files = request.entries.map(([name, data]) => ({ path: `${STAGING}/${name}`, data }));
  files.push({ path: "/tmp/gx-dirs", data: request.dirs.map((dir) => nul(dir)).join("") });
  files.push({ path: "/tmp/gx-modes", data: Object.entries(request.modes).map(([name, mode]) => nul(mode, name)).join("") });
  await sandbox.files.write(files);
  const stage = await runShell(sandbox, stageScript, { cwd: "/home/user", timeoutMs: 15_000 });
  if (stage.exitCode !== 0) {
    // Without the root-only checks the learner's code could read or alter them,
    // so the run is refused rather than evaluated in place.
    throw shellFailure(`the isolated Shell test runner is unavailable: ${String(stage.stderr || stage.stdout || "").slice(0, 300)}`, "The isolated Shell test runner is unavailable, so this task was not evaluated.");
  }
  const run = `sudo -n env GX_ROOT=/opt/gx GX_LEARNER=${STAGING}/learner timeout -k 3 ${Math.max(5, Math.floor(commandTimeoutMs / 1000) - 3)} bash /opt/gx/tests/run.sh`;
  try {
    const result = await runShell(sandbox, run, { cwd: "/home/user", timeoutMs: commandTimeoutMs });
    const timedOut = result.exitCode === 124 || result.exitCode === 137;
    return {
      passed: result.exitCode === 0,
      stdout: truncate(result.stdout),
      stderr: truncate(result.stderr),
      exitCode: result.exitCode,
      timedOut,
      durationMS: Date.now() - started,
    };
  } catch (error) {
    if (isTimeout(error)) {
      return { passed: false, stdout: "", stderr: "Execution exceeded the allowed time limit.", exitCode: -1, timedOut: true, durationMS: Date.now() - started };
    }
    throw error;
  }
}

const sessionRunner = `#!/bin/bash
cd "$GX_WS" || exit 97
read -r GX_REL < /tmp/gx-cwd-in 2>/dev/null || GX_REL=""
if [ -n "$GX_REL" ] && [ -d "$GX_REL" ]; then cd -- "$GX_REL" || true; fi
rm -f /tmp/gx-status /tmp/gx-cwd
ulimit -f 8192 -n 256 -u 600 2>/dev/null
GX_CMD=$(cat /tmp/gx-cmd; printf x); GX_CMD=\${GX_CMD%x}
trap 'GX_S=$?; pwd -P >/tmp/gx-cwd 2>/dev/null; echo "$GX_S" >/tmp/gx-status' EXIT
eval "$GX_CMD"
`;

const manifestScript = `set -u
cd ${WORKSPACE}
while IFS= read -r -d '' kind; do
  case $kind in
    d) IFS= read -r -d '' p; mkdir -p -- "$p" ;;
    l) IFS= read -r -d '' target; IFS= read -r -d '' p; mkdir -p -- "$(dirname -- "$p")"; ln -sfn -- "$target" "$p" ;;
    m) IFS= read -r -d '' mode; IFS= read -r -d '' p; chmod "$mode" -- "$p" 2>/dev/null || true ;;
  esac
done < /tmp/gx-manifest
`;

const snapshotProgram = `
import base64, json, os, sys
WS = ${JSON.stringify(WORKSPACE)}
MAX_ENTRIES, MAX_FILE, MAX_TOTAL, SCAN_LIMIT = ${shellLimits.maxEntries}, ${shellLimits.maxFileBytes}, ${shellLimits.maxSnapshotBytes}, 5000
def valid(p):
    return 0 < len(p) <= 160 and not any(c in p for c in "\\\\\\0\\n") and not p.startswith("/") and all(x not in ("", ".", "..") for x in p.split("/"))
entries, total, truncated, scanned = [], 0, False, 0
for root, dirs, files in os.walk(WS, followlinks=False):
    dirs.sort(); files.sort()
    for name in dirs + files:
        scanned += 1
        if scanned > SCAN_LIMIT:
            truncated = True; break
        full = os.path.join(root, name)
        rel = os.path.relpath(full, WS)
        if not valid(rel):
            truncated = True; continue
        if len(entries) >= MAX_ENTRIES:
            truncated = True; continue
        try:
            st = os.lstat(full)
        except OSError:
            continue
        mode = format(st.st_mode & 0o777, "03o")
        if os.path.islink(full):
            entries.append({"path": rel, "type": "symlink", "content": os.readlink(full)})
        elif os.path.isdir(full):
            entries.append({"path": rel, "type": "dir", "mode": mode})
        elif os.path.isfile(full):
            entry = {"path": rel, "type": "file", "mode": mode, "size": st.st_size}
            if st.st_size > MAX_FILE or total + st.st_size > MAX_TOTAL:
                entry["omitted"] = True; truncated = True
            else:
                data = open(full, "rb").read()
                try:
                    entry["content"] = data.decode("utf-8")
                    if "\\0" in entry["content"]:
                        raise UnicodeDecodeError("utf-8", b"", 0, 1, "nul")
                except UnicodeDecodeError:
                    entry["content"] = base64.b64encode(data).decode("ascii"); entry["encoding"] = "base64"
                total += len(entry["content"])
            entries.append(entry)
    else:
        continue
    break
cwd = ""
try:
    value = open("/tmp/gx-cwd").read().strip()
    real = os.path.realpath(value)
    if real == WS:
        cwd = ""
    elif real.startswith(WS + "/") and os.path.isdir(real):
        cwd = os.path.relpath(real, WS)
        if not valid(cwd): cwd = ""
except Exception:
    cwd = ""
json.dump({"entries": entries, "cwd": cwd, "truncated": truncated}, sys.stdout)
`;

export async function runShellSession(sandbox, request, { truncate, started }) {
  const { workspace, cwd, command } = request;
  const files = [];
  const manifest = [];
  for (const entry of workspace.entries) {
    if (entry.type === "dir") manifest.push(nul("d", entry.path));
    if (entry.type === "file") files.push({ path: `${WORKSPACE}/${entry.path}`, data: toData(entry) });
  }
  for (const entry of workspace.entries) {
    if (entry.type === "symlink") manifest.push(nul("l", entry.content ?? "", entry.path));
  }
  // Apply modes deepest-first so a read-only directory cannot block its children.
  const withModes = workspace.entries.filter((entry) => entry.type !== "symlink" && entry.mode);
  withModes.sort((a, b) => b.path.split("/").length - a.path.split("/").length);
  for (const entry of withModes) manifest.push(nul("m", entry.mode, entry.path));
  files.push({ path: "/tmp/gx-manifest", data: manifest.join("") });
  files.push({ path: "/tmp/gx-cmd", data: command });
  files.push({ path: "/tmp/gx-cwd-in", data: `${cwd}\n` });
  files.push({ path: "/tmp/gx-run.sh", data: sessionRunner });
  files.push({ path: "/tmp/gx-manifest.sh", data: manifestScript });
  files.push({ path: "/tmp/gx-snapshot.py", data: snapshotProgram });
  await sandbox.commands.run(`mkdir -p ${WORKSPACE}`, { cwd: "/home/user", timeoutMs: 5_000 });
  await sandbox.files.write(files);
  const prepare = await runShell(sandbox, "bash /tmp/gx-manifest.sh", { cwd: "/home/user", timeoutMs: 10_000 });
  if (prepare.exitCode !== 0) throw shellFailure(`could not prepare the workspace: ${String(prepare.stderr || "").slice(0, 200)}`, "The Shell workspace could not be prepared.");

  // Run as the sandbox user with no way to gain privileges (no sudo, no setuid).
  const seconds = shellLimits.sessionCommandSeconds;
  const run = `timeout -k 2 ${seconds} setpriv --no-new-privs env -i HOME=${WORKSPACE} PATH=/usr/local/bin:/usr/bin:/bin USER=user LOGNAME=user LANG=C.UTF-8 TERM=dumb SHELL=/bin/bash GX_WS=${WORKSPACE} bash --noprofile --norc /tmp/gx-run.sh </dev/null`;
  let result;
  let timedOut = false;
  try {
    result = await runShell(sandbox, run, { cwd: WORKSPACE, timeoutMs: (seconds + 8) * 1000 });
  } catch (error) {
    if (!isTimeout(error)) throw error;
    timedOut = true;
    result = { stdout: "", stderr: "", exitCode: -1 };
  }
  // The timeout command exits 124 when it stopped the command. A command that exits 124 on
  // its own recorded that same status before exiting, so the two can be told apart.
  if (!timedOut && (result.exitCode === 124 || result.exitCode === 137)) {
    const recorded = await runShell(sandbox, "cat /tmp/gx-status 2>/dev/null", { cwd: "/home/user", timeoutMs: 5_000 });
    if (String(recorded.stdout || "").trim() !== String(result.exitCode)) timedOut = true;
  }

  let snapshot;
  const taken = await runShell(sandbox, "python3 /tmp/gx-snapshot.py", { cwd: "/home/user", timeoutMs: 15_000 });
  if (taken.exitCode === 0) {
    try {
      snapshot = JSON.parse(taken.stdout);
    } catch {
      snapshot = undefined;
    }
  }
  if (!snapshot) throw shellFailure("could not read the workspace after the command", "The sandbox could not read your workspace back after that command (it may have removed something it needs). Your files were not changed.");
  const stderr = timedOut ? `${result.stderr || ""}${result.stderr ? "\n" : ""}The command was stopped after ${seconds} seconds.` : result.stderr;
  return {
    passed: result.exitCode === 0 && !timedOut,
    stdout: truncate(result.stdout),
    stderr: truncate(stderr),
    exitCode: timedOut ? -1 : result.exitCode,
    timedOut,
    durationMS: Date.now() - started,
    snapshot,
  };
}
