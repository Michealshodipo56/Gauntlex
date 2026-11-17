import assert from "node:assert/strict";
import test from "node:test";
import { createExecutor } from "../src/execution.mjs";
import { validateShellCourse } from "../src/shellcourse.mjs";

const testRequest = (overrides = {}) => ({
  language: "shellcourse",
  mode: "test",
  files: { "learner/solution.sh": "echo hi\n", "tests/lib.sh": "# lib\n", "tests/run.sh": "# run\n" },
  modes: { "learner/solution.sh": "755", "tests/run.sh": "755" },
  ...overrides,
});

function fakeSandbox({ stageExit = 0, runResult = { exitCode: 0, stdout: "PASS ok\n--\n1 of 1 checks passed\n", stderr: "" }, snapshot, commandResult } = {}) {
  const log = { writes: [], commands: [], killed: false, options: undefined };
  const sandbox = {
    files: { write: async (files) => { log.writes.push(...files); } },
    commands: {
      run: async (command, options) => {
        log.commands.push({ command, options });
        if (command.includes("sudo -n mkdir")) return { exitCode: stageExit, stdout: "", stderr: stageExit ? "sudo: not found" : "" };
        if (command.includes("sudo -n env GX_ROOT")) return runResult;
        if (command.includes("gx-snapshot.py")) return { exitCode: 0, stdout: JSON.stringify(snapshot ?? { entries: [], cwd: "", truncated: false }), stderr: "" };
        if (command.includes("gx-run.sh")) return commandResult ?? { exitCode: 0, stdout: "out\n", stderr: "" };
        return { exitCode: 0, stdout: "", stderr: "" };
      },
    },
    kill: async () => { log.killed = true; },
  };
  return { sandbox, log };
}

const executorFor = (sandbox, log) => createExecutor({ apiKey: "test-key", sandboxFactory: async (_template, options) => { log.options = options; return sandbox; } });

test("Shell checks stage learner files, hide the checks from the learner and run them as root", async () => {
  const { sandbox, log } = fakeSandbox();
  const result = await executorFor(sandbox, log)(testRequest({ dirs: ["notes"] }));
  assert.equal(result.passed, true);
  assert.equal(log.options.allowInternetAccess, false);
  const paths = log.writes.map((file) => file.path);
  assert.ok(paths.includes("/home/user/gx/learner/solution.sh"));
  assert.ok(paths.includes("/home/user/gx/tests/run.sh"));
  const modes = log.writes.find((file) => file.path === "/tmp/gx-modes").data;
  assert.ok(modes.includes("755\0learner/solution.sh\0"));
  const stage = log.commands.find((entry) => entry.command.includes("sudo -n mkdir")).command;
  assert.match(stage, /sudo -n mv tests \/opt\/gx\/tests/);
  assert.match(stage, /sudo -n chmod -R go-rwx \/opt\/gx\/tests/);
  const run = log.commands.find((entry) => entry.command.includes("sudo -n env GX_ROOT"));
  assert.match(run.command, /GX_ROOT=\/opt\/gx GX_LEARNER=\/home\/user\/gx\/learner/);
  assert.match(run.command, /timeout -k 3 \d+ bash \/opt\/gx\/tests\/run\.sh$/);
  assert.equal(log.killed, true);
});

test("Shell checks fail closed when the root-only runner cannot be set up", async () => {
  const { sandbox, log } = fakeSandbox({ stageExit: 1 });
  await assert.rejects(executorFor(sandbox, log)(testRequest()), (error) => {
    assert.equal(error.shell, true);
    assert.equal(error.status, 502);
    assert.match(error.publicMessage, /not evaluated/);
    return true;
  });
  assert.ok(!log.commands.some((entry) => entry.command.includes("sudo -n env GX_ROOT")), "checks must never run in place");
  assert.equal(log.killed, true);
});

test("Shell check validation rejects traversal, missing checks and bad modes", () => {
  assert.throws(() => validateShellCourse(testRequest({ files: { "learner/../x": "y", "tests/run.sh": "#" } })), /path/);
  assert.throws(() => validateShellCourse(testRequest({ files: { "other/x": "y", "tests/run.sh": "#" } })), /path/);
  assert.throws(() => validateShellCourse(testRequest({ files: { "learner/a.sh": "echo" } })), /server-owned checks/);
  assert.throws(() => validateShellCourse(testRequest({ modes: { "learner/solution.sh": "rwx" } })), /mode/);
  assert.throws(() => validateShellCourse(testRequest({ dirs: ["../up"] })), /directory/);
  assert.throws(() => validateShellCourse({ language: "shellcourse", mode: "run", files: {} }), /mode/);
  assert.equal(validateShellCourse(testRequest()).kind, "test");
});

const session = (overrides = {}) => ({
  language: "shellcourse",
  mode: "session",
  command: "ls -l",
  cwd: "",
  workspace: { entries: [{ path: "notes", type: "dir", mode: "755" }, { path: "notes/a.txt", type: "file", mode: "644", content: "alpha\n" }, { path: "blob.bin", type: "file", encoding: "base64", content: "AAEC", mode: "600" }, { path: "link", type: "symlink", content: "notes" }] },
  ...overrides,
});

test("Shell sessions pass the command as data, drop privileges and return the workspace", async () => {
  const injected = "echo hi'; touch /tmp/pwned; echo '";
  const snapshot = { entries: [{ path: "made", type: "dir", mode: "755" }], cwd: "made", truncated: false };
  const { sandbox, log } = fakeSandbox({ snapshot });
  const result = await executorFor(sandbox, log)(session({ command: injected, cwd: "notes" }));
  assert.equal(result.stdout, "out\n");
  assert.equal(result.exitCode, 0);
  assert.equal(result.timedOut, false);
  assert.deepEqual(result.snapshot, snapshot);
  assert.equal(log.writes.find((file) => file.path === "/tmp/gx-cmd").data, injected);
  assert.equal(log.writes.find((file) => file.path === "/tmp/gx-cwd-in").data, "notes\n");
  const files = Object.fromEntries(log.writes.map((file) => [file.path, file.data]));
  assert.equal(files["/home/user/workspace/notes/a.txt"], "alpha\n");
  assert.ok(files["/home/user/workspace/blob.bin"] instanceof ArrayBuffer);
  assert.equal(new Uint8Array(files["/home/user/workspace/blob.bin"]).length, 3);
  const manifest = files["/tmp/gx-manifest"];
  assert.ok(manifest.includes("l\0notes\0link\0"));
  assert.ok(manifest.includes("d\0notes\0"));
  const run = log.commands.find((entry) => entry.command.includes("gx-run.sh")).command;
  assert.match(run, /setpriv --no-new-privs env -i /);
  assert.match(run, /timeout -k 2 12 /);
  assert.ok(!run.includes("touch /tmp/pwned"), "the learner command must never be interpolated into the shell command");
  assert.equal(log.killed, true);
});

test("Shell sessions report exit status and distinguish a timeout from exit 124", async () => {
  let recorded = "124\n";
  const sandbox = fakeSandbox({ commandResult: { exitCode: 124, stdout: "", stderr: "" } });
  sandbox.sandbox.commands.run = ((original) => async (command, options) => (command.includes("cat /tmp/gx-status") ? { exitCode: 0, stdout: recorded, stderr: "" } : original(command, options)))(sandbox.sandbox.commands.run);
  const execute = executorFor(sandbox.sandbox, sandbox.log);
  const natural = await execute(session());
  assert.equal(natural.timedOut, false);
  assert.equal(natural.exitCode, 124);
  recorded = "143\n";
  const stopped = await execute(session());
  assert.equal(stopped.timedOut, true);
  assert.match(stopped.stderr, /stopped after 12 seconds/);
});

test("Shell session validation bounds commands and workspaces", () => {
  assert.throws(() => validateShellCourse(session({ command: "" })), /command/);
  assert.throws(() => validateShellCourse(session({ command: "x".repeat(4001) })), /command/);
  assert.throws(() => validateShellCourse(session({ workspace: undefined })), /workspace/);
  assert.throws(() => validateShellCourse(session({ cwd: "../x" })), /working directory/);
  assert.throws(() => validateShellCourse(session({ workspace: { entries: [{ path: "/etc/passwd", type: "file" }] } })), /path/);
  assert.throws(() => validateShellCourse(session({ workspace: { entries: [{ path: "a", type: "file" }, { path: "a", type: "dir" }] } })), /path/);
  assert.throws(() => validateShellCourse(session({ workspace: { entries: [{ path: "a", type: "device" }] } })), /type/);
  assert.throws(() => validateShellCourse(session({ workspace: { entries: Array.from({ length: 101 }, (_, i) => ({ path: `f${i}`, type: "file" })) } })), /too many/);
  assert.equal(validateShellCourse(session({ cwd: "." })).cwd, "");
});
