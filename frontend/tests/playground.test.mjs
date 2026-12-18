import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const encode = value => 'data:text/javascript;base64,' + Buffer.from(value).toString("base64");
const compile = async name => ts.transpileModule(await readFile(new URL("../src/lib/" + name + ".ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const languages = encode(await compile("programmingLanguages"));
const { runCommand, studioLanguage, snapshotWorkspace, validStudioPath, loadWorkspace, saveWorkspace } =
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
test("legacy files migrate and the full workspace survives reload", () => {
  const cache = new Map([["gauntlex.playground.workspace.v1", JSON.stringify({
    files:[{id:"one",name:"hello.js",code:"console.log(42)"}],activeFileId:"one",
  })]]);
  Object.defineProperty(globalThis,"localStorage",{ configurable:true,value:{
    getItem:key=>cache.get(key),setItem:(key,value)=>cache.set(key,value),
  }});
  try {
    const workspace = loadWorkspace();
    assert.equal(workspace.files[0].path, "hello.js");
    const modified = {...workspace, dirs:["assets"],tabs:[],active:null};
    assert.equal(saveWorkspace(modified),true);
    assert.deepEqual(loadWorkspace(),modified);
  } finally { delete globalThis.localStorage; }
});
