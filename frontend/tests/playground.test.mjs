import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const encode = value => 'data:text/javascript;base64,' + Buffer.from(value).toString("base64");
const compile = async name => ts.transpileModule(await readFile(new URL("../src/lib/" + name + ".ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const languages = encode(await compile("programmingLanguages"));
const { runCommand, studioLanguage, snapshotWorkspace, validStudioPath, loadWorkspace, saveWorkspace, playgroundOwner } =
  await import(encode((await compile("playgroundWorkspace")).replace('"./programmingLanguages"', JSON.stringify(languages))));

test("opening arbitrary file types does not promise an unavailable compiler", () => {
  assert.equal(studioLanguage("nested/game.swift"), "swift");
  assert.equal(studioLanguage("unknown.xyz"), "plaintext");
  assert.equal(runCommand("game.swift", []), undefined);
});
test("running the selected nested file keeps its working directory", () => {
  assert.equal(runCommand("new folder/ask.py", []), "(cd './new folder' && python3 -u './ask.py')");
  assert.equal(runCommand("src/main.ts", []), "(cd './src' && tsx './main.ts')");
  assert.equal(runCommand("../main.py", []), undefined);
  assert.equal(runCommand("src/file\u0000.py", []), undefined);
});
test("project snapshots retain nested files, empty directories, and byte limits", () => {
  assert.equal(validStudioPath("project/tests/example 2.py"), true);
  assert.equal(validStudioPath("project//sample.py"), false);
  assert.deepEqual(snapshotWorkspace([{id:"x",path:"src/cmd/app.py",code:"print('ok')"}], ["empty"]), {
    files: {"src/cmd/app.py":"print('ok')"}, dirs:["empty","src/cmd","src"],
  });
  assert.throws(() => snapshotWorkspace([{id:"x",path:"main.txt",code:"🌱".repeat(25_001)}], []), /100 KB/);
});
test("workspace autosave isolates guests and accounts and does not claim unowned drafts", () => {
  const guest = playgroundOwner(null), a = playgroundOwner("user-A"), b = playgroundOwner("user-B");
  assert.notEqual(guest, playgroundOwner("guest"));
  const privateFile = { id:"private", path:"private.py", code:"account A private code" };
  const privateWorkspace = { files:[privateFile], dirs:["assets"], tabs:[privateFile.id], active:privateFile.id };
  const previous = new Map([
    ["gauntlex.playground.ide.v2", JSON.stringify(privateWorkspace)],
    ["gauntlex.playground.workspace.v1", JSON.stringify({
      files:[{ id:"legacy",name:"old.js",code:"unowned private code" }],activeFileId:"legacy",
    })],
  ]);
  const store = cache => ({ getItem:key=>cache.get(key),setItem:(key,value)=>cache.set(key,value) });
  Object.defineProperty(globalThis,"localStorage",{configurable:true,value:store(previous)});
  Object.defineProperty(globalThis,"sessionStorage",{configurable:true,value:store(new Map())});
  try {
    const starter = loadWorkspace(guest);
    assert.equal(starter.files[0].path,"main.py");
    assert.deepEqual(loadWorkspace(a),starter);
    assert.equal(saveWorkspace(a,privateWorkspace),true);
    assert.deepEqual(loadWorkspace(a),privateWorkspace);
    assert.deepEqual(loadWorkspace(b),starter);
    assert.deepEqual(loadWorkspace(guest),starter);
    const guestWorkspace = {...starter,dirs:["guest-only"]};
    assert.equal(saveWorkspace(guest,guestWorkspace),true);
    assert.deepEqual(loadWorkspace(guest),guestWorkspace);
    assert.deepEqual(loadWorkspace(a),privateWorkspace);
    assert.deepEqual(loadWorkspace(b),starter);
    assert.equal(previous.has("gauntlex.playground.ide.v3:guest"),false);
    assert.equal(previous.get("gauntlex.playground.ide.v2"),JSON.stringify(privateWorkspace));
  } finally { delete globalThis.localStorage; delete globalThis.sessionStorage; }
});
