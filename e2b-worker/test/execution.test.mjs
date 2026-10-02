import assert from "node:assert/strict";
import test from "node:test";
import { createExecutor, validateSubmission } from "../src/execution.mjs";

test("rejects traversal and unsupported languages", () => {
  assert.throws(() => validateSubmission({ language: "go", mode: "run", files: { "../main.go": "package main" } }), /invalid source file path/);
  assert.throws(() => validateSubmission({ language: "brainfuck", mode: "run", files: { "main.bf": "+" } }), /unsupported language/);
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
