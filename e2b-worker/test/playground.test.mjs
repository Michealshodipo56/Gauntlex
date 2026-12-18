import { test } from "node:test";
import assert from "node:assert/strict";
import { createPlaygroundTerminal, guestTerminalLimits, terminalLimits } from "../src/playground.mjs";

const alice = "a".repeat(64);
const bob = "b".repeat(64);

function fixture(t, capacity = 3, prompt = "", now = Date.now) {
  const calls = [];
  const booted = [];
  const terminal = createPlaygroundTerminal({
    capacity, now, template: "gauntlex-runtime", apiKey: "fixture-not-a-secret",
    sandboxFactory: async (template, options) => {
      const shell = {writes: [], terminals: [], snapshots: 0};
      booted.push(shell);
      calls.push(["sandbox", template, options]);
      return {
        files: {
          makeDir: async (...args) => calls.push(["dir", ...args]),
          write: async (...args) => {
            if (shell.stageError) {
              const error = shell.stageError;
              shell.stageError = null;
              throw error;
            }
            calls.push(["files", ...args]);
          },
        },
        commands: {run: async (...args) => {
          calls.push(["cmd", ...args]);
          if (args[0].startsWith("mktemp")) return {stdout: "/tmp/gauntlex-run." + String(++shell.snapshots).padStart(12, "0") + "\n"};
          return {stdout:""};
        }},
        pty: {
          create: async (opts) => {
            shell.emit = opts.onData;
            calls.push(["pty", opts]);
            const pid = 42 + shell.terminals.length;
            const exited = new Promise(resolve => { shell.exit = resolve; });
            shell.terminals.push({opts, exit:shell.exit});
            return {pid, disconnect: async () => {}, wait: () => exited};
          },
          sendInput: async (pid, bytes) => {
            const terminal = shell.terminals[pid-42];
            const bootstrap = bytes.toString().match(/gauntlex-ready-([a-f0-9]+)\\037/);
            if (bootstrap) {
              if (shell.bootstrapError) {
                const error = shell.bootstrapError;
                shell.bootstrapError = null;
                throw error;
              }
              const marker = "\x1egauntlex-ready-" + bootstrap[1] + "\x1f";
              // Simulate a fragmented marker preceded by a raw login prompt;
              // neither should ever make it into the browser output stream.
              terminal.opts.onData(Buffer.from("user@private: /tmp/private $ " + marker.slice(0, 15)));
              const sourcing = bytes.toString().match(/builtin source "([^"]+)"/);
              terminal.script = sourcing?.[1];
              terminal.completion = Buffer.from("\x1egauntlex-completed-" + bootstrap[1] + "\x1f");
              terminal.opts.onData(Buffer.from(marker.slice(15) + (sourcing ? "" : prompt)));
              return;
            }
            shell.writes.push([pid, bytes]);
          },
          resize: async (...args) => calls.push(["resize", ...args]),
          kill: async pid => {
            calls.push(["stop-pty",pid]);
            shell.terminals[pid-42].exit();
            return true;
          },
        },
        kill: async () => calls.push(["kill"]),
      };
    },
  });
  t.after(terminal.teardown);
  return { calls, booted,
    open: (owner, files = {"main.py":"print(input())"}, dirs = ["src/empty"], command) => terminal.operate({owner, action: "open", cols: 80, rows: 24, files, dirs, command}),
    operate: (owner, action, id, data = {}) => terminal.operate({owner, action, id, ...data}),
    guest: (owner, action, id, data = {}) => terminal.operate({owner, action, id, cols:80, rows:24, files:{}, ...data},true),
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
  await assert.rejects(f.open(alice), {status:429});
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
  assert.equal(closed.reason, "exit");
  assert.equal(closed.data, "");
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

test("three runs stage separate snapshots but reuse the isolated VM and clean prompt cursor", async t => {
  const f = fixture(t, 3, "gauntlex $ ");
  const {id} = await f.open(alice);
  const firstShell = f.booted[0].terminals[0];
  firstShell.opts.onData(Buffer.from("initial"));
  const before = await f.operate(alice, "read", id);
  const run = i => f.operate(alice, "restart", id, {files:{"main.py":"print("+i+")"}, dirs:["new"], cols:80, rows:24, command:"python3 main.py"});
  await run(1);
  firstShell.opts.onData(Buffer.from("late obsolete output"));
  const nextShell = f.booted[0].terminals[1];
  nextShell.opts.onData(Buffer.from("first run\r\ngauntlex $ "));
  await run(2);
  nextShell.opts.onData(Buffer.from("more obsolete output"));
  f.booted[0].terminals[2].opts.onData(Buffer.from("second run\r\ngauntlex $ "));
  await run(3);
  f.booted[0].terminals[3].opts.onData(Buffer.from("third run\r\ngauntlex $ "));
  const result = await f.operate(alice, "read", id, {cursor: before.cursor});
  const visible = "\r\nfirst run\r\ngauntlex $ \r\nsecond run\r\ngauntlex $ \r\nthird run\r\ngauntlex $ ";
  assert.equal(result.closed, false);
  assert.equal(result.cursor, before.cursor + Buffer.byteLength(visible));
  assert.equal(Buffer.from(result.data,"base64").toString(), visible);
  assert.equal(f.booted.length, 1);
  assert.deepEqual(f.booted[0].writes, [], "Run must not be typed into the PTY");
  const uploads = f.calls.filter(c => c[0] === "files").slice(1).map(([, entries]) => entries[0]);
  assert.deepEqual(uploads.map(x=>x.path), [1,2,3].map(i=>"/tmp/gauntlex-run.00000000000"+i+"/main.py"));
  assert.deepEqual(uploads.map(x=>x.data), ["print(1)","print(2)","print(3)"]);
  for (const [index, upload] of f.calls.filter(c => c[0] === "files").slice(1).entries()) {
    const script = upload[1][1];
    assert.match(script.path, /^\/tmp\/\.gauntlex-command-/);
    assert.match(script.data, /\npython3 main\.py\n$/);
    assert.equal(f.booted[0].terminals[index+1].script, script.path);
  }
  assert.deepEqual(f.calls.filter(c => c[0] === "stop-pty").map(c => c[1]), [42,43,44]);
  await assert.rejects(f.operate(bob, "restart", id, {command:"pwd"}), {status:404});
  await assert.rejects(f.operate(alice, "restart", id, {files:{},cols:80,rows:24,command:"pwd\nls"}), {status:400});
});

test("waiting readers wake promptly on output or closure and are bounded per session", async t => {
  const f = fixture(t);
  const {id} = await f.open(alice);
  const first = f.operate(alice, "read", id, {waitMs: 1200});
  const second = f.operate(alice, "read", id, {waitMs: 1200});
  await assert.rejects(f.operate(alice, "read", id, {waitMs: 1200}), {status:429});
  await assert.rejects(f.operate(alice, "read", id, {waitMs: 1201}), {status:400});
  const start = performance.now();
  setTimeout(() => f.booted[0].emit(Buffer.from("ready")), 10);
  const packets = await Promise.all([first,second]);
  assert.ok(performance.now()-start < 900, "read should wake instead of waiting to time out");
  assert.deepEqual(packets, [0,1].map(() => ({data:"cmVhZHk=", cursor:5, closed:false,running:false,longPoll:true})));
  const waiting = f.operate(alice, "read", id, {waitMs:1200,cursor:5});
  await f.operate(alice, "close", id);
  assert.deepEqual(await waiting, {data:"",cursor:5,closed:true,running:false,longPoll:true});
});

test("two owner tabs have independent sandboxes, input streams and cleanup", async t => {
  const f = fixture(t, 3, "gauntlex $ ");
  const first = await f.open(alice, {"a.py":"first"});
  const second = await f.open(alice, {"b.py":"second"});
  assert.notEqual(first.id, second.id);
  assert.equal(f.booted.length, 2);
  await assert.rejects(f.open(alice), {status:409});
  f.booted[0].emit(Buffer.from("only the first"));
  f.booted[1].emit(Buffer.from("only the second"));
  await f.operate(alice,"write",first.id,{data:"Aw=="}); // Ctrl+C
  await f.operate(alice,"write",second.id,{data:Buffer.from("reply\r").toString("base64")});
  assert.deepEqual(f.booted[0].writes, [[42,Buffer.from([3])]]);
  assert.deepEqual(f.booted[1].writes, [[42,Buffer.from("reply\r")]]);
  const packets = await Promise.all([first,second].map(item => f.operate(alice,"read",item.id)));
  assert.deepEqual(packets.map(p=>Buffer.from(p.data,"base64").toString()), ["gauntlex $ only the first","gauntlex $ only the second"]);
  await f.operate(alice,"close",first.id);
  await assert.rejects(f.operate(alice,"read",first.id), {status:404});
  assert.equal((await f.operate(alice,"read",second.id)).closed,false);
  await f.operate(alice,"write",second.id,{data:"DQ=="});
  assert.equal(f.booted[1].writes.length,2);
  assert.equal((await f.open(alice)).id.length,36);
});

test("failed replacement does not close or disrupt the existing terminal", async t => {
  const f = fixture(t);
  const {id} = await f.open(alice);
  const shell = f.booted[0];
  const options = {files:{"test.py":"print(1)"},cols:80,rows:24,command:"python3 test.py"};
  shell.bootstrapError = new Error("provider-header-must-not-escape");
  await assert.rejects(f.operate(alice,"restart",id,options), error => {
    assert.equal(error.status,502);
    assert.match(error.message,/replacement shell did not start.*current terminal is still open/i);
    assert.doesNotMatch(error.message,/provider-header/);
    return true;
  });
  shell.stageError = new Error("ambiguous network acknowledgement");
  await assert.rejects(f.operate(alice,"restart",id,options), {status:502});
  assert.deepEqual(f.calls.filter(c=>c[0]==="stop-pty").map(c=>c[1]), [43]);
  assert.equal(f.calls.filter(c=>c[0]==="kill").length,0);
  shell.terminals[0].opts.onData(Buffer.from("still alive"));
  assert.equal(Buffer.from((await f.operate(alice,"read",id)).data,"base64").toString(),"still alive");
  await f.operate(alice,"write",id,{data:"Aw=="});
  assert.deepEqual(shell.writes,[[42,Buffer.from([3])]]);

  shell.bootstrapError = Object.assign(new Error("process not found"),{name:"NotFoundError"});
  await f.operate(alice,"restart",id,options);
  assert.deepEqual(shell.writes,[[42,Buffer.from([3])]]);
  assert.equal((await f.operate(alice,"read",id)).closed,false);
  assert.deepEqual(f.calls.filter(c=>c[0]==="stop-pty").map(c=>c[1]), [43,42]);
});

test("an opening Run starts quietly, then preserves real program output and typed bytes", async t => {
  const f = fixture(t, 3, "gauntlex $ ");
  const opened = await f.open(alice, {"main.py":"print(input())"}, [], "python3 main.py");
  assert.equal(opened.ran, true);
  assert.equal((await f.operate(alice, "read", opened.id)).data, "");
  const shell = f.booted[0];
  const script = f.calls.find(c=>c[0]==="files")[1][1];
  assert.match(script.data, /\npython3 main\.py\n$/);
  assert.equal(shell.terminals[0].script, script.path);
  shell.emit(Buffer.from("Your name? "));
  await f.operate(alice, "write", opened.id, {data:Buffer.from("Micheal\r").toString("base64")});
  const completed = shell.terminals[0].completion;
  shell.emit(new Uint8Array(Buffer.concat([Buffer.from("Micheal\r\nMicheal\r\n"),completed.subarray(0,8)])));
  shell.emit(new Uint8Array(Buffer.concat([completed.subarray(8),Buffer.from("gauntlex $ ")])));
  const result = await f.operate(alice, "read", opened.id);
  assert.equal(Buffer.from(result.data, "base64").toString(), "Your name? Micheal\r\nMicheal\r\ngauntlex $ ");
  assert.deepEqual(shell.writes, [[42, Buffer.from("Micheal\r")]]);
  assert.equal(result.running, false);
});

test("running output delays idle close; listening does not and absolute expiry still applies", async t => {
  let time = 0;
  const f = fixture(t, 3, "", () => time);
  const first = await f.open(alice);
  time += terminalLimits.idleMs - 1;
  f.booted[0].emit(Buffer.from("working"));
  time += terminalLimits.idleMs - 1;
  const working = await f.operate(alice,"read",first.id);
  assert.equal(working.closed,false);
  time += 2;
  const idle = await f.operate(alice,"read",first.id,{cursor:working.cursor});
  assert.equal(idle.reason,"idle");
  assert.equal(idle.data,"");
  assert.equal(idle.cursor,working.cursor);
  const second = await f.open(alice);
  time += terminalLimits.lifetimeMs - 10;
  f.booted[1].emit(Buffer.from("still working"));
  time += 10;
  const expired = await f.operate(alice,"read",second.id);
  assert.equal(expired.reason,"expired");
  assert.equal(Buffer.from(expired.data,"base64").toString(),"still working");
});

test("Run waiting for input ignores the idle cutoff, but interrupted expiry is explicit", async t => {
  let time = 0;
  const f = fixture(t, 3, "", () => time);
  const {id} = await f.open(alice, {"main.py":"print(input())"}, [], "python3 main.py");
  f.booted[0].emit(Buffer.from("Input: "));
  time += terminalLimits.idleMs + 1;
  const waiting = await f.operate(alice,"read",id);
  assert.equal(waiting.closed,false);
  assert.equal(waiting.running,true);
  await f.operate(alice,"write",id,{data:Buffer.from("answer\r").toString("base64")});
  time = terminalLimits.lifetimeMs;
  const expired = await f.operate(alice,"read",id,{cursor:waiting.cursor});
  assert.deepEqual(expired,{data:"",cursor:waiting.cursor,closed:true,running:false,reason:"expired",interrupted:true});

  const second = await f.open(alice, {"main.py":"print(input())"}, [], "python3 main.py");
  time += terminalLimits.idleMs + 1;
  f.booted[1].emit(f.booted[1].terminals[0].completion);
  assert.equal((await f.operate(alice,"read",second.id)).running,false);
  time += terminalLimits.idleMs;
  const idle = await f.operate(alice,"read",second.id);
  assert.deepEqual(idle,{data:"",cursor:0,closed:true,running:false,reason:"idle"});
});

test("guest terminal preserves signed-in capacity and the same no-network VM boundaries", async t => {
  const f = fixture(t, 2);
  const guest = await f.guest(alice, "open");
  const options = f.calls[0][2];
  assert.equal(options.allowInternetAccess, false);
  assert.equal(options.network.allowPublicTraffic, false);
  assert.equal(options.timeoutMs, guestTerminalLimits.lifetimeMs);
  await assert.rejects(f.guest(bob, "open"), { status: 429 });
  await assert.rejects(f.guest(alice, "open"), { status: 409 });
  await assert.rejects(f.operate(alice, "read", guest.id), { status:404 });
  await assert.rejects(f.guest(bob, "read", guest.id), { status:404 });
  const signedIn = await f.open(bob);
  await assert.rejects(f.guest(bob, "read", signedIn.id), { status:404 });
  await f.guest(alice, "close", guest.id);
});

test("guest workspace and lifetime limits apply below authenticated limits", async t => {
  let current = 0;
  const f = fixture(t, 2, "", () => current);
  await assert.rejects(f.guest(alice, "open", undefined, {files:{"main.py":"a".repeat(guestTerminalLimits.fileBytes+1)}}), {status:400});
  const {id} = await f.guest(alice, "open");
  current += guestTerminalLimits.lifetimeMs;
  const expired = await f.guest(alice, "read", id);
  assert.equal(expired.reason,"expired");
  assert.equal(expired.closed,true);
});

test("a single terminal worker slot is reserved for signed-in users", async t => {
  const f = fixture(t, 1);
  await assert.rejects(f.guest(alice, "open"), {status:429});
  assert.ok((await f.open(bob)).id);
});

test("replacing guest identities does not bypass the worker-wide allocation budget", async t => {
  let current = 0;
  const f = fixture(t, 3, "", () => current);
  for (let i = 0; i < 16; i++) {
    const owner = i.toString(16).padStart(64, "0");
    const {id} = await f.guest(owner, "open");
    await f.guest(owner, "close", id);
  }
  await assert.rejects(f.guest(alice, "open"), {status:429});
  assert.ok((await f.open(bob)).id);
  current += 600_000;
  assert.ok((await f.guest(alice, "open")).id);
});
