import assert from "node:assert/strict";
import test from "node:test";
import { createExecutor, validateSubmission } from "../src/execution.mjs";

test("Python tests install bundled pytest when the runtime lacks it", async () => {
  const commands = [];
  const uploaded = [];
  let envs;
  const execute = createExecutor({ apiKey: "test-key", sandboxFactory: async () => ({
    files: { write: async files => uploaded.push(...files) },
    commands: { run: async (command, options) => {
      commands.push(command);
      envs = options?.envs || envs;
      if (command.includes("pytest --version")) return { exitCode: 1, stdout: "", stderr: "No module named pytest" };
      return { exitCode: 0, stdout: "1 passed", stderr: "" };
    } },
    kill: async () => {},
  }) });
  const result = await execute({ language: "python", mode: "test", files: { "starter/main.py": "print('Hello, world!')\n", "tests/test_main.py": "def test_ok():\n    assert True\n" } });
  assert.equal(result.passed, true);
  assert.ok(commands.some((command) => command.includes("pip install") && command.includes("--no-index") && command.includes("--find-links /tmp/gauntlex-wheels")));
  for (const prefix of ["pytest-8.4.2-", "iniconfig-", "packaging-", "pluggy-", "pygments-"]) {
    const wheel = uploaded.find(file => file.path.startsWith("/tmp/gauntlex-wheels/" + prefix));
    assert.ok(wheel?.path.endsWith(".whl"), "missing wheel " + prefix);
    assert.ok(wheel.data.byteLength > 0);
  }
  assert.equal(commands.at(-1), "python3 -m pytest tests -q --tb=no -p no:cacheprovider");
  assert.equal(envs.PYTHONPATH, "/tmp/gauntlex-py");
});

test("Python tests skip the wheel install when pytest is already present", async () => {
  const commands = [];
  const execute = createExecutor({ apiKey: "test-key", sandboxFactory: async () => ({
    files: { write: async () => {} },
    commands: { run: async (command) => {
      commands.push(command);
      return { exitCode: 0, stdout: "pytest 8.4.2", stderr: "" };
    } },
    kill: async () => {},
  }) });
  await execute({ language: "python", mode: "test", files: { "starter/main.py": "print('Hello, world!')\n", "tests/test_main.py": "def test_ok():\n    assert True\n" } });
  assert.deepEqual(commands, ["python3 -m pytest --version", "python3 -m pytest tests -q --tb=no -p no:cacheprovider"]);
});

test("Python checks use pytest and preserve the authored directory layout", () => {
  const checked = validateSubmission({ language: "python", mode: "test", files: { "starter/solution.py": "# learner", "tests/test_solution.py": "# trusted" } });
  assert.match(checked.command, /python3 -m pytest tests -q --tb=no/);
  assert.equal(checked.entries.length, 2);
});

test("Python file execution safely quotes arguments and supplies stdin", async () => {
  const writes = [];
  let command;
  const execute = createExecutor({ apiKey: "test-key", sandboxFactory: async () => ({
    files: { write: async value => writes.push(...value) },
    commands: { run: async value => { command = value; return { exitCode: 0, stdout: "ok", stderr: "" }; } },
    kill: async () => {},
  }) });
  await execute({ language: "python", mode: "run", runFile: "solution.py", args: ["a'b", "$(touch nope)"], stdin: "7\n5\n", files: { "solution.py": "# learner" } });
  assert.match(command, /^'python3' 'solution.py'/);
  assert.ok(command.includes("'a'\\''b'"));
  assert.ok(command.includes("'$(touch nope)'"));
  assert.match(command, /< \/tmp\/gauntlex-stdin.data$/);
  assert.ok(writes.some(file => file.path === "/tmp/gauntlex-stdin.data" && file.data === "7\n5\n"));
  assert.throws(() => validateSubmission({ language: "python", mode: "run", runFile: "../secret.py", files: { "main.py": "# learner" } }), /run file/);
});

test("rejects traversal and unsupported languages", () => {
  assert.throws(() => validateSubmission({ language: "go", mode: "run", files: { "../main.go": "package main" } }), /invalid source file path/);
  assert.throws(() => validateSubmission({ language: "brainfuck", mode: "run", files: { "main.bf": "+" } }), /unsupported language/);
});

test("formal TypeScript evaluation typechecks before running trusted assertions", () => {
  const checked = validateSubmission({ language: "typescript", mode: "test", files: { "main.ts": "let username: string = 'Ada';" } });
  assert.match(checked.command, /^node "\$\(npm root -g\)\/typescript\/lib\/tsc\.js" --strict --noEmit/);
  assert.match(checked.command, /&& tsx main.ts$/);
});

test("runs in a network-disabled disposable sandbox", async () => {
  const calls = [];
  let killed = false;
  const execute = createExecutor({
    apiKey: "test-key",
    template: "gauntlex",
    sandboxFactory: async (template, options) => {
      calls.push({ template, createOptions: options });
      return ({
      files: { write: async (files) => calls.push({ files }) },
      commands: { run: async (command, options) => {
        calls.push({ command, options });
        return { exitCode: 0, stdout: "ok\n", stderr: "" };
      } },
      kill: async () => { killed = true; },
      template,
      options,
      });
    },
  });

  const result = await execute({ language: "go", mode: "test", files: { "main.go": "package main" } });
  assert.equal(result.passed, true);
  assert.equal(result.exitCode, 0);
  assert.equal(calls.length, 3);
  assert.equal(calls[0].createOptions.allowInternetAccess, false);
  assert.equal(calls[2].command, "go test ./...");
  assert.equal(calls[2].options.cwd, "/home/user/submission");
  assert.equal(calls[2].options.envs.GO111MODULE, "off");
  assert.equal(killed, true);
});

test("runs standalone Go files without requiring go.mod", async () => {
  let command;
  const execute = createExecutor({
    apiKey: "test-key",
    sandboxFactory: async () => ({
      files: { write: async () => {} },
      commands: { run: async (value) => {
        command = value;
        return { exitCode: 0, stdout: "hello\n", stderr: "" };
      } },
      kill: async () => {},
    }),
  });
  await execute({ language: "go", mode: "run", files: { "main.go": "package main" } });
  assert.equal(command, "go run ./*.go");
});

test("always destroys the sandbox when execution fails", async () => {
  let killed = false;
  const execute = createExecutor({
    apiKey: "test-key",
    sandboxFactory: async () => ({
      files: { write: async () => {} },
      commands: { run: async () => { throw new Error("provider unavailable"); } },
      kill: async () => { killed = true; },
    }),
  });
  await assert.rejects(() => execute({ language: "python", mode: "run", files: { "main.py": "print(1)" } }), /provider unavailable/);
  assert.equal(killed, true);
});
