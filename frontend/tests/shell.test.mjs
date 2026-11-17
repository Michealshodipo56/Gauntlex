import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import ts from "typescript";

// Compile TypeScript helpers with the project's compiler, following relative
// imports so modules that import the generated catalogs load as they do in the app.
const cache = new Map();
async function load(file) {
  const absolute = path.resolve(path.dirname(fileURLToPath(import.meta.url)), file);
  if (cache.has(absolute)) return cache.get(absolute);
  const promise = (async () => {
    const source = await readFile(absolute, "utf8");
    let { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
    const imports = [...outputText.matchAll(/from "(\.[^"]+)"/g)].map((match) => match[1]);
    for (const specifier of imports) {
      const target = path.resolve(path.dirname(absolute), specifier);
      const module = await load(`${target}.ts`);
      const url = `data:text/javascript;base64,${Buffer.from(module.__source).toString("base64")}`;
      outputText = outputText.replaceAll(`from "${specifier}"`, `from "${url}"`);
    }
    const encoded = `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`;
    const exports = await import(encoded);
    return Object.assign({ __source: outputText }, exports);
  })();
  cache.set(absolute, promise);
  return promise;
}

const course = await load("../src/lib/shellCourse.ts");
const workspace = await load("../src/lib/shellWorkspace.ts");
const paths = await load("../src/lib/learningPaths.ts");
const pathsApi = await load("../src/lib/learningPathsApi.ts");
const { taskHref } = await load("../src/lib/taskHref.ts");
const content = (await load("../src/generated/shellCurriculumContent.ts")).shellContent;
const { shellUnits, shellModules } = course;

const emptyProgress = (overrides = {}) => ({
  completed: [], submitted: [], attempts: {}, auditPassed: [], completedAt: {}, codingSeconds: 0,
  unlocked: [], locked: [], gated: {}, current: "", xp: 0, streak: 0, total: 0,
  recentActivity: [], submissions: {}, achievements: [], updatedAt: "", ...overrides,
});

test("Shell curriculum keeps the authored SH-001..SH-076 order and module layout", async () => {
  assert.equal(shellUnits.length, 76);
  assert.deepEqual(shellUnits.map((unit) => unit.order), Array.from({ length: 76 }, (_, index) => index + 1));
  assert.deepEqual(shellUnits.map((unit) => unit.id), Array.from({ length: 76 }, (_, index) => `SH-${String(index + 1).padStart(3, "0")}`));
  assert.equal(new Set(shellUnits.map((unit) => unit.slug)).size, 76);
  for (const unit of shellUnits) assert.match(unit.slug, /^shell-\d{3}-/);
  // The ordering document states the module ranges; the catalog must match them exactly.
  const readme = await readFile(new URL("../../shell-curriculum/README.md", import.meta.url), "utf8");
  const ranges = [...readme.matchAll(/`exercises\/([a-z-]+)\/`: SH-(\d+) through SH-(\d+)/g)].map((match) => [match[1], Number(match[2]), Number(match[3])]);
  assert.equal(ranges.length, 7);
  assert.equal(shellModules.length, 7);
  ranges.forEach(([directory, first, last], index) => {
    const units = shellUnits.filter((unit) => unit.module === index + 1);
    assert.equal(shellModules[index].directory, directory);
    assert.equal(units[0].order, first);
    assert.equal(units.at(-1).order, last);
    assert.equal(units.length, last - first + 1);
  });
});

test("every Shell task has authored instructions, deliverables and starter files, and no checks", () => {
  for (const unit of shellUnits) {
    const entry = content[unit.slug];
    assert.ok(entry, `${unit.slug} has content`);
    assert.match(entry.brief, new RegExp(`^# ${unit.id} — `));
    assert.ok(entry.contract.length > 20, `${unit.slug} has a workspace contract`);
    assert.ok(entry.deliverables.length >= 1);
    assert.deepEqual([...entry.deliverables], [...unit.deliverables]);
    for (const name of entry.deliverables) assert.equal(workspace.validateWorkspacePath(name), "", `${unit.slug}: ${name}`);
    // Acceptance checks and reference solutions stay on the server.
    assert.equal(JSON.stringify(entry).includes("gx_run"), false, `${unit.slug} must not ship check code`);
    assert.equal(Object.hasOwn(entry, "check"), false);
    const state = workspace.starterWorkspace(entry.starter);
    for (const name of entry.deliverables) assert.ok(workspace.findEntry(state, name), `${unit.slug} starts with ${name}`);
  }
});

test("briefs split into the authored Description, Requirements, Tips and Example sections", () => {
  const sections = course.shellBriefSections(content["shell-001-where-am-i"].brief);
  assert.match(sections.Description, /absolute path of the current working directory/);
  assert.match(sections.Requirements, /`pwd`/);
  assert.match(sections.Tips, /absolute path starts at `\/`/);
  assert.match(sections.Tips, /How to approach it/);
  assert.match(sections.Example, /```text\n\/home\/learner\/projects\n```/);
  assert.equal(sections.Description.includes("**Requirements**"), false);
  // A label inside a fenced example is content, not a section boundary.
  const fenced = course.shellBriefSections("# T\n\n**Description**\n\nx\n\n**Example**\n\n```text\n**Tips**\n```\n");
  assert.equal(fenced.Tips, "");
  assert.match(fenced.Example, /\*\*Tips\*\*/);
});

test("Shell is a selectable, released course with its own destination", async () => {
  const shell = paths.findLearningPath("shell");
  assert.equal(shell.available, true);
  assert.match(shell.subtitle, /76/);
  assert.equal(paths.learningPathDestination("shell"), "/curriculum");
  const saved = [];
  const api = async (url, init) => { saved.push([url, JSON.parse(init.body).path]); return { activePath: "shell", enrolledPaths: ["full-stack", "shell"] }; };
  assert.deepEqual(await pathsApi.saveLearningSelection(api, "shell"), { activePath: "shell", enrolledPaths: ["full-stack", "shell"] });
  assert.deepEqual(saved, [["/api/me/learning-paths", "shell"]]);
});

test("task links open the course the task belongs to", () => {
  assert.equal(taskHref("shell-001-where-am-i"), "/courses/shell/tasks/shell-001-where-am-i");
  assert.equal(course.shellTaskHref(shellUnits[0]), "/courses/shell/tasks/shell-001-where-am-i");
  assert.equal(taskHref("python-001-hello"), "/courses/python/tasks/python-001-hello");
  assert.equal(taskHref("0-shell"), "/tasks/0-shell");
  assert.equal(taskHref("hello"), "/tasks/hello");
});

test("task status follows the server snapshot; locked and gated tasks are not playable", () => {
  const [first, second, third] = shellUnits;
  const progress = emptyProgress({ unlocked: [second.slug], current: second.slug, completed: [first.slug] });
  assert.equal(course.shellUnitStatus(first, progress), "completed");
  assert.equal(course.shellUnitStatus(second, progress), "current");
  assert.equal(course.shellUnitStatus(third, progress), "locked");
  // The server withholds a gated task even if the local catalog says otherwise.
  const gated = emptyProgress({ unlocked: [second.slug], current: second.slug, gated: { [second.slug]: "needs a trusted evaluator" } });
  assert.equal(course.shellUnitStatus(second, gated), "locked");
  assert.equal(course.shellGateReason(second, gated), "needs a trusted evaluator");
  assert.equal(course.shellGateReason(second, progress), "");
  assert.equal(course.shellUnitStatus(second, emptyProgress({ submitted: [second.slug] })), "auditing");
});

test("module progress excludes gated tasks and navigation follows authored order", () => {
  const unit = shellUnits[0];
  const moduleUnits = course.getShellModuleUnits(1);
  assert.equal(moduleUnits.length, 10);
  const progress = emptyProgress({ completed: [moduleUnits[0].slug], gated: { [moduleUnits[1].slug]: "gated" }, current: moduleUnits[2].slug });
  assert.deepEqual(course.shellModuleProgress(1, progress), { completed: 1, total: 9, status: "current" });
  assert.equal(course.shellModuleProgress(2, emptyProgress()).status, "locked");
  assert.equal(course.nextShellUnit(unit).id, "SH-002");
  assert.equal(course.previousShellUnit(unit), undefined);
  assert.equal(course.previousShellUnit(shellUnits[1]).id, "SH-001");
  assert.equal(course.nextShellUnit(shellUnits.at(-1)), undefined);
});

test("workspace files and folders can be created, edited, renamed and deleted", () => {
  let state = workspace.starterWorkspace({ files: [{ path: "solution.sh", mode: "644", content: "#!/usr/bin/env bash\n" }], dirs: ["data"] });
  assert.deepEqual(state.entries.map((entry) => entry.path), ["data", "solution.sh"]);
  let result = workspace.createFile(state, "data/input.txt", "a\nb\n");
  assert.equal(result.error, "");
  state = result.state;
  assert.equal(workspace.findEntry(state, "data/input.txt").content, "a\nb\n");
  result = workspace.createFile(state, "deep/er/file name.txt");
  assert.equal(result.error, "");
  assert.ok(workspace.findEntry(result.state, "deep") && workspace.findEntry(result.state, "deep/er"), "parents are created");
  assert.match(workspace.createFile(state, "solution.sh").error, /already exists/);
  assert.match(workspace.createFile(state, "solution.sh/x").error, /parent/);
  for (const bad of ["../x", "/etc/x", "a//b", "a/./b", "a\\b", "a\nb", ""]) assert.notEqual(workspace.createFile(state, bad).error, "", JSON.stringify(bad));
  result = workspace.updateFileContent(state, "solution.sh", "echo hi\n");
  assert.equal(workspace.findEntry(result.state, "solution.sh").content, "echo hi\n");
  assert.match(workspace.updateFileContent(state, "solution.sh", "x".repeat(100_001)).error, /limited/);
  result = workspace.renameEntry(state, "data", "inputs");
  assert.ok(workspace.findEntry(result.state, "inputs/input.txt"));
  assert.equal(workspace.findEntry(result.state, "data/input.txt"), undefined);
  assert.match(workspace.renameEntry(state, "data", "data/sub").error, /into itself/);
  const removed = workspace.deleteEntry({ ...state, cwd: "data" }, "data");
  assert.deepEqual(removed.entries.map((entry) => entry.path), ["solution.sh"]);
  assert.equal(removed.cwd, "");
});

test("entries sort so a folder is followed by its children", () => {
  const state = workspace.starterWorkspace({
    files: [{ path: "a.txt", mode: "644", content: "" }, { path: "a/b.txt", mode: "644", content: "" }, { path: "z", mode: "644", content: "" }],
    dirs: [],
  });
  assert.deepEqual(state.entries.map((entry) => entry.path), ["a", "a/b.txt", "a.txt", "z"]);
});

test("the executable bit toggles like chmod and is sent with deliverables", () => {
  let state = workspace.starterWorkspace({ files: [{ path: "run.sh", mode: "644", content: "echo hi\n" }], dirs: [] });
  assert.equal(workspace.isExecutableMode(workspace.findEntry(state, "run.sh").mode), false);
  state = workspace.toggleExecutable(state, "run.sh");
  assert.equal(workspace.findEntry(state, "run.sh").mode, "755");
  assert.deepEqual(workspace.deliverablePayload(state, ["run.sh"]), { files: { "run.sh": "echo hi\n" }, modes: { "run.sh": "755" }, missing: [] });
  state = workspace.toggleExecutable(state, "run.sh");
  assert.equal(workspace.findEntry(state, "run.sh").mode, "644");
});

test("deliverables report what is missing and never send binary files or extra files", () => {
  const state = {
    cwd: "",
    entries: [
      { path: "solution.sh", type: "file", mode: "644", content: "x" },
      { path: "extra.sh", type: "file", mode: "755", content: "evil" },
      { path: "blob.bin", type: "file", mode: "644", content: "AAEC", encoding: "base64" },
      { path: "dir", type: "dir", mode: "755" },
    ],
  };
  const payload = workspace.deliverablePayload(state, ["solution.sh", "blob.bin", "dir", "absent.sh"]);
  assert.deepEqual(Object.keys(payload.files), ["solution.sh"]);
  assert.deepEqual(payload.missing, ["blob.bin", "dir", "absent.sh"]);
});

test("a terminal result replaces the workspace and drops files too large to carry", () => {
  const before = workspace.starterWorkspace({ files: [{ path: "solution.sh", mode: "644", content: "old" }], dirs: [] });
  const snapshot = {
    cwd: "out",
    entries: [
      { path: "out", type: "dir", mode: "755" },
      { path: "out/a.txt", type: "file", mode: "644", content: "made by the command\n" },
      { path: "run.sh", type: "file", mode: "755", content: "echo hi\n" },
      { path: "big.log", type: "file", mode: "644", omitted: true, size: 250000 },
      { path: "link", type: "symlink", content: "out/a.txt" },
      { path: "../escape", type: "file", content: "x" },
    ],
  };
  const { state, notices } = workspace.applySnapshot(before, snapshot);
  assert.deepEqual(state.entries.map((entry) => entry.path), ["link", "out", "out/a.txt", "run.sh"]);
  assert.equal(state.cwd, "out");
  assert.equal(workspace.findEntry(state, "run.sh").mode, "755");
  assert.equal(workspace.findEntry(state, "link").target, "out/a.txt");
  assert.equal(notices.length, 1);
  assert.match(notices[0], /big\.log is larger than 100 KB/);
  assert.equal(workspace.findEntry(state, "big.log"), undefined);
  // An unknown cwd falls back to the root rather than pointing at nothing.
  assert.equal(workspace.applySnapshot(before, { cwd: "missing", entries: [] }).state.cwd, "");
  // A failed request leaves the workspace untouched.
  assert.equal(workspace.applySnapshot(before, undefined).state, before);
  assert.match(workspace.applySnapshot(before, { entries: [], truncated: true }).notices[0], /more than 100/);
});

test("terminal requests carry the workspace but never omitted entries", () => {
  const state = { cwd: "d", entries: [
    { path: "d", type: "dir", mode: "755" },
    { path: "d/a", type: "file", mode: "644", content: "hi" },
    { path: "gone", type: "file", mode: "644", omitted: true },
    { path: "l", type: "symlink", mode: "777", target: "d/a" },
  ] };
  const request = workspace.toSnapshot(state);
  assert.equal(request.cwd, "d");
  assert.deepEqual(request.entries.map((entry) => entry.path), ["d", "d/a", "l"]);
  assert.equal(request.entries[1].content, "hi");
  assert.equal(request.entries[2].content, "d/a");
});

test("terminal output shows stdout, stderr and the real exit status", () => {
  const ok = workspace.formatTerminalResult({ stdout: "one\ntwo\n", stderr: "", exitCode: 0, durationMS: 12 });
  assert.deepEqual(ok, [
    { kind: "stdout", text: "one" }, { kind: "stdout", text: "two" },
    { kind: "ok", text: "exit status 0 · 12 ms" },
  ]);
  const failed = workspace.formatTerminalResult({ stdout: "", stderr: "ls: cannot access 'x'\n", exitCode: 2 });
  assert.deepEqual(failed, [{ kind: "stderr", text: "ls: cannot access 'x'" }, { kind: "fail", text: "exit status 2" }]);
  const timeout = workspace.formatTerminalResult({ stdout: "", stderr: "", exitCode: 124, timedOut: true, durationMS: 12000 });
  assert.equal(timeout.at(-1).kind, "fail");
  assert.match(timeout.at(-1).text, /timed out/);
  // Blank lines are output too.
  assert.deepEqual(workspace.formatTerminalResult({ stdout: "a\n\nb\n", exitCode: 0 }).slice(0, 3).map((line) => line.text), ["a", "", "b"]);
});

test("only help, clear and check are handled by the page; every other command goes to the sandbox", () => {
  assert.equal(workspace.builtinCommand("clear"), "clear");
  assert.equal(workspace.builtinCommand("  help "), "help");
  assert.equal(workspace.builtinCommand("check"), "check");
  for (const command of ["ls", "echo clear", "check --all", "bash solution.sh", "pwd"]) assert.equal(workspace.builtinCommand(command), null, command);
  assert.equal(workspace.validateCommand("ls"), "");
  assert.match(workspace.validateCommand("x".repeat(4001)), /limited/);
});

test("saved workspaces restore only when well formed", () => {
  const state = workspace.starterWorkspace({ files: [{ path: "solution.sh", mode: "755", content: "echo hi\n" }], dirs: ["d"] });
  const saved = { version: 1, state: { ...state, cwd: "d" }, activePath: "solution.sh", history: ["ls", "pwd"] };
  assert.deepEqual(workspace.parseSavedWorkspace(workspace.serializeWorkspace(saved)), saved);
  assert.equal(workspace.parseSavedWorkspace(null), null);
  assert.equal(workspace.parseSavedWorkspace("{not json"), null);
  assert.equal(workspace.parseSavedWorkspace(JSON.stringify({ version: 2, state })), null);
  assert.equal(workspace.parseSavedWorkspace(JSON.stringify({ version: 1, state: { entries: [{ path: "../x", type: "file" }], cwd: "" } })), null);
  assert.equal(workspace.parseSavedWorkspace(JSON.stringify({ version: 1, state: { entries: [{ path: "a", type: "device" }], cwd: "" } })), null);
});

test("the prompt shows the working directory", () => {
  assert.equal(workspace.promptPath(""), "~");
  assert.equal(workspace.promptPath("logs/archive"), "~/logs/archive");
});
