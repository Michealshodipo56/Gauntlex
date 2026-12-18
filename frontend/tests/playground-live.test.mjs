import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";
async function load(file) {
  const source=await readFile(new URL("../src/lib/"+file+".ts",import.meta.url),"utf8");
  const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
  return import("data:text/javascript;base64,"+Buffer.from(code).toString("base64"));
}
const {equalRooms,mergeRoom}=await load("playgroundRoomMerge");
const {createPlaygroundZip}=await load("playgroundZip");
const project=(files,dirs=[])=>({files,dirs});
test("concurrent edits to separate files and disjoint parts of a file merge without overwriting",()=>{
  const base=project({"a.js":"let a=1;\nlet b=2;","b.js":"before"});
  const left=project({"a.js":"let a=4;\nlet b=2;","b.js":"left"});
  const right=project({"a.js":"let a=1;\nlet b=8;","b.js":"before","c.js":"right"});
  const result=mergeRoom(base,left,right);
  assert.deepEqual(result.conflicts,[]);
  assert.deepEqual(result.project.files,{"a.js":"let a=4;\nlet b=8;","b.js":"left","c.js":"right"});
});
test("concurrent overlapping changes keep local work until a choice is made",()=>{
  const base=project({"main.py":"before"}),left=project({"main.py":"first"}),right=project({"main.py":"second"});
  assert.deepEqual(mergeRoom(base,left,right).conflicts,["main.py"]);
  assert.deepEqual(mergeRoom(base,left,right).project,left);
  assert.deepEqual(mergeRoom(base,left,right,"theirs").project,right);
});
test("file/folder conflicts and room comparison preserve structural integrity",()=>{
  const base=project({}),left=project({"src":"left"}),right=project({"src/app.js":"right"},["src"]);
  assert.deepEqual(mergeRoom(base,left,right).conflicts,["src"]);
  assert.ok(equalRooms(mergeRoom(base,left,right,"theirs").project,right));
});
test("ZIP includes nested names and empty folders; rejects path escape",async()=>{
  const bytes=Buffer.from(await createPlaygroundZip([{path:"src/main.py",code:"print('hi')"}],["empty"]).arrayBuffer());
  assert.equal(bytes.readUInt32LE(0),0x04034b50);
  const tail=bytes.length-22;
  assert.equal(bytes.readUInt32LE(tail),0x06054b50);
  assert.equal(bytes.readUInt16LE(tail+10),2);
  assert.ok(bytes.includes(Buffer.from("empty/")) && bytes.includes(Buffer.from("src/main.py")));
  assert.throws(()=>createPlaygroundZip([{path:"../evil",code:"x"}],[]));
});
