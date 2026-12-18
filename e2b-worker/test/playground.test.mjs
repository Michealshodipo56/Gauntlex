import { test } from "node:test";
import assert from "node:assert/strict";
import { createPlaygroundTerminal, terminalLimits } from "../src/playground.mjs";

const alice = "a".repeat(64);
const bob = "b".repeat(64);

function fixture(t, capacity = 3) {
  const calls = [];
  const booted = [];
  const terminal = createPlaygroundTerminal({
    capacity, template: "gauntlex-runtime", apiKey: "fixture-not-a-secret",
    sandboxFactory: async (template, options) => {
      const shell = {writes: []};
      booted.push(shell);
      calls.push(["sandbox", template, options]);
      return {
        files: {
          makeDir: async (...args) => calls.push(["dir", ...args]),
          write: async (...args) => calls.push(["files", ...args]),
        },
        commands: {run: async (...args) => calls.push(["cmd", ...args])},
        pty: {
          create: async (opts) => {
            shell.emit = opts.onData;
            calls.push(["pty", opts]);
            const exited = new Promise(resolve => { shell.exit = resolve; });
            return {pid: 42, disconnect: async () => {}, wait: () => exited};
          },
          sendInput: async (pid, bytes) => shell.writes.push([pid, bytes]),
          resize: async (...args) => calls.push(["resize", ...args]),
        },
        kill: async () => calls.push(["kill"]),
      };
    },
  });
  t.after(terminal.teardown);
  return { calls, booted,
    open: (owner, files = {"main.py":"print(input())"}, dirs = ["src/empty"]) => terminal.operate({owner, action: "open", cols: 80, rows: 24, files, dirs}),
    operate: (owner, action, id, data = {}) => terminal.operate({owner, action, id, ...data}),
  };
}

test("stages project files in one private network-disabled sandbox and routes true PTY bytes", async t => {
  const f = fixture(t);
  const {id} = await f.open(alice, {"src/main.py": "print(input())"});
  assert.equal(f.calls[0][1], "gauntlex-runtime");
  assert.equal(f.calls[0][2].allowInternetAccess, false);
  assert.equal(f.calls[0][2].network.allowPublicTraffic, false);
  assert.equal(f.calls[2][1], "mkdir -p -- '/home/user/gauntlex-playground/src' '/home/user/gauntlex-playground/src/empty'");
  assert.equal(f.calls[3][1][0].path, "/home/user/gauntlex-playground/src/main.py");
  assert.equal(f.calls[4][1].user, "user");
  f.booted[0].emit(Buffer.from([0x1b,0x5b,0x33,0x32,0x6d,0xf0,0x9f]));
  const first = await f.operate(alice, "read", id);
  assert.deepEqual(Buffer.from(first.data, "base64"), Buffer.from([0x1b,0x5b,0x33,0x32,0x6d,0xf0,0x9f]));
  f.booted[0].emit(Buffer.from([0x91,0x8b]));
  assert.deepEqual(Buffer.from((await f.operate(alice, "read", id, {cursor: first.cursor})).data, "base64"), Buffer.from([0x91,0x8b]));
  await f.operate(alice, "write", id, {data: Buffer.from("Sam\r").toString("base64"), cols: 100, rows: 32});
  assert.deepEqual(f.booted[0].writes[0], [42, Buffer.from("Sam\r")]);
  assert.equal(f.calls.at(-1)[0], "resize");
  await f.operate(alice, "close", id);
  assert.equal(f.calls.at(-1)[0], "kill");
  await assert.rejects(f.operate(alice, "read", id), {status:404});
});

test("another account cannot access a terminal, and capacity and owner limits hold", async t => {
  const f = fixture(t, 1);
  const {id} = await f.open(alice);
  for (const action of ["read","write","close"]) await assert.rejects(f.operate(bob, action, id), {status:404});
  await assert.rejects(f.open(alice), {status:409});
  await assert.rejects(f.open(bob), {status:429});
  await f.operate(alice,"close",id);
  await f.open(bob);
});

test("bounded output provides reset cursor; shell exit cleans up the VM", async t => {
  const f = fixture(t);
  const {id} = await f.open(alice);
  f.booted[0].emit(Buffer.alloc(terminalLimits.outputBytes + 10, "x"));
  const first = await f.operate(alice, "read", id);
  assert.equal(first.reset, true);
  assert.equal(first.cursor, terminalLimits.outputBytes + 10);
  assert.equal(Buffer.from(first.data, "base64").length, terminalLimits.outputBytes);
  f.booted[0].exit();
  await new Promise(resolve => setImmediate(resolve));
  const closed = await f.operate(alice, "read", id, {cursor:first.cursor});
  assert.equal(closed.closed, true);
  assert.match(Buffer.from(closed.data, "base64").toString(), /Shell exited/);
  assert.equal(f.calls.at(-1)[0], "kill");
});

test("validates workspace conflicts, malformed input and cursors", async t => {
  const f = fixture(t);
  await assert.rejects(f.open(alice, {"file":"x","file/child":"y"}), {status:400});
  await assert.rejects(f.open(alice, {"file":"x"}, ["file"]), {status:400});
  assert.equal(f.booted.length, 0);
  const {id} = await f.open(alice);
  await assert.rejects(f.operate(alice, "read", id, {cursor:1}), {status:400});
  await assert.rejects(f.operate(alice, "write", id, {data:"a"}), {status:400});
  await assert.rejects(f.operate(alice, "write", id, {cols:80}), {status:400});
});
