import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import ts from "typescript";

// Compile pure TS helpers with the project's existing compiler; no new runner.
async function load(relative) {
  const source = await readFile(new URL(relative, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
}
const { mergeNotebookNotes, reconcileSavedNote } = await load("../src/lib/notebookDrafts.ts");
const { menuPosition } = await load("../src/lib/menuPosition.ts");
const { previewCanPlay, previewKeyboardChapter } = await load("../src/lib/heroPreview.ts");
const { experimentGreeting } = await load("../src/lib/landingExperiment.ts");
const { resolveApiBaseUrl, requestTimeoutMs } = await load("../src/lib/api.ts");
const { siteUrl, absoluteAsset, sharePreview } = await load("../src/lib/siteMeta.ts");
const { markdownToHtml } = await load("../src/lib/markdown.ts");
const { learningPaths, findLearningPath, learningPathDestination, authDestination, signupCallbackURL, readSignupDraft, SIGNUP_DRAFT_KEY } = await load("../src/lib/learningPaths.ts");
const { loadLearningSelection, saveLearningSelection } = await load("../src/lib/learningPathsApi.ts");
const typeScriptSequence = JSON.parse(await readFile(new URL("../../typescript-curriculum/curriculum/sequence.json", import.meta.url), "utf8"));
const { pythonModules, pythonUnits } = await load("../src/generated/pythonCurriculum.ts");
const { challengeBriefSections, parsePythonCommand } = await load("../src/lib/challengeBrief.ts");
const { parseBrief } = await load("../src/lib/curriculumBrief.ts");

test("example blocks ignore blank-line spacing while preserving code", () => {
  const blocks = parseBrief("### Example Output\n\n\n\n```text\nHello, world!\n  indented line\n\nlast line\n```\n\n", "First Signal");
  assert.deepEqual(blocks, [
    { type: "heading", level: 3, text: "Example Output" },
    { type: "code", text: "Hello, world!\n  indented line\n\nlast line" },
  ]);
});

test("TypeScript curriculum preserves its authored sequence", () => {
  assert.equal(typeScriptSequence.modules.length, 22);
  assert.equal(typeScriptSequence.units.length, 427);
  assert.equal(typeScriptSequence.units[0].id, "B1.1");
  assert.equal(typeScriptSequence.units.at(-1).id, "C31997");
  assert.deepEqual(typeScriptSequence.units.map(unit => unit.order), Array.from({ length: 427 }, (_, index) => index + 1));
});

test("every TypeScript module references the exact ordered units", () => {
  const ids = new Set(typeScriptSequence.units.map(unit => unit.id));
  const arranged = typeScriptSequence.modules.flatMap(module => module.units);
  assert.equal(arranged.length, typeScriptSequence.units.length);
  assert.equal(new Set(arranged).size, arranged.length);
  for (const id of arranged) assert.equal(ids.has(id), true, `unknown unit ${id}`);
  assert.deepEqual(arranged, typeScriptSequence.units.map(unit => unit.id));
});

test("TypeScript units resolve to local content or pinned external sources", async () => {
  for (const unit of typeScriptSequence.units) {
    if (unit.instruction_path) {
      await access(new URL(`../../typescript-curriculum/${unit.instruction_path}`, import.meta.url));
      continue;
    }
    assert.match(unit.instruction_url, /^https:\/\/github\.com\/.+\/[a-f0-9]{40}\//);
  }
});

test("Python uses all 409 authored challenges in numeric prerequisite order", async () => {
  assert.equal(pythonModules.length, 23);
  assert.equal(pythonUnits.length, 409);
  assert.equal(new Set(pythonUnits.map(unit => unit.slug)).size, 409);
  assert.deepEqual(pythonUnits.map(unit => unit.order), Array.from({ length: 409 }, (_, i) => i + 1));
  assert.equal(pythonUnits[0].title, "First Signal");
  assert.equal(pythonUnits.at(-1).title, "Local Link Inspector");
  const positions = new Map(pythonUnits.map(unit => [unit.slug, unit.order]));
  for (const unit of pythonUnits) {
    assert.match(unit.instructionPath, /^gauntlex\/\d{2}-.+\/\d{3}-.+\/README\.md$/);
    assert.match(unit.instructionUrl, /\/blob\/[a-f0-9]{40}\/gauntlex\//);
    assert.equal(unit.external, false);
    for (const prerequisite of unit.prerequisites) assert.ok(positions.get(prerequisite) < unit.order);
    const brief = await readFile(new URL(`../../python-curriculum/${unit.instructionPath}`, import.meta.url), "utf8");
    assert.equal(brief.split(/\r?\n/)[0], `# ${unit.title}`);
    await access(new URL(`../../python-curriculum/${unit.editablePath}`, import.meta.url));
    const sections = challengeBriefSections(brief);
    for (const tab of ["Description", "Examples", "Requirements", "Tips"]) assert.ok(sections[tab], `${unit.slug}: empty ${tab}`);
    const examples = parseBrief(sections.Examples, unit.title);
    assert.ok(examples.length, `${unit.slug}: examples render no blocks`);
    assert.ok(examples.every(block => block.type !== "paragraph" || block.text.trim()), `${unit.slug}: blank spacing block`);
  }
  assert.equal(pythonUnits[314].slug, "python-315-safe-relative-path");
  assert.equal(pythonUnits[314].prerequisites[0], "python-314-http-api-server");
  assert.equal(pythonUnits.filter(unit => unit.module === 18).length, 9);
});

test("challenge tabs retain input/output examples, constraints and deliverables", () => {
  const sections = challengeBriefSections("# Demo\n\n## Description\nBuild something.\n## Requirements\nReturn a value.\n## Constraints\nNo network.\n## Deliverables\nA script.\n## Tips\nThink first.\n## Example Input\n```text\n## this is input\n```\n## Example Output\nready\n");
  assert.match(sections.Examples, /## this is input/);
  assert.match(sections.Examples, /Example Output/);
  assert.match(sections.Requirements, /No network/);
  assert.match(sections.Requirements, /A script/);
  assert.equal(sections.Description, "Build something.");
});

test("Python terminal preserves quoted arguments and selects checks explicitly", () => {
  assert.deepEqual(parsePythonCommand('python main.py add "Write tests"', "main.py"), { check: false, args: ["add", "Write tests"] });
  assert.deepEqual(parsePythonCommand("python solution.py", "solution.py"), { check: false, args: [] });
  assert.deepEqual(parsePythonCommand("python -m pytest tests -q", "solution.py"), { check: true, args: [] });
  assert.throws(() => parsePythonCommand("python main.py", "solution.py"), /Use python solution.py/);
  assert.throws(() => parsePythonCommand("python main.py 'unfinished", "main.py"), /quoted/);
});

test("a missing learning-path endpoint does not block existing Full Stack learners", async () => {
  const missing = Object.assign(new Error("404 page not found"), { status: 404 });
  const api = async () => { throw missing; };
  assert.deepEqual(await loadLearningSelection(api), { activePath: "full-stack", enrolledPaths: ["full-stack"] });
  assert.deepEqual(await loadLearningSelection(api, true), { activePath: "", enrolledPaths: [] });
  assert.deepEqual(await saveLearningSelection(api, "full-stack"), { activePath: "full-stack", enrolledPaths: ["full-stack"] });
});

test("the current learning-path API remains authoritative", async () => {
  const calls = [];
  const api = async (path, init) => { calls.push([path, init?.method]); return { activePath: "" }; };
  assert.deepEqual(await loadLearningSelection(api), { activePath: "", enrolledPaths: [] });
  assert.deepEqual(calls, [["/api/me/learning-paths", undefined]]);
});

test("legacy signup saves names and username while preserving profile settings", async () => {
  const current = { email: "ada@example.com", avatarUrl: "avatar.png", bio: "My bio", publicProfile: false, showProgress: false };
  let saved;
  const api = async (path, init) => {
    if (path === "/api/me/learning-paths") throw { status: 404 };
    assert.equal(path, "/api/me/profile");
    if (!init) return current;
    assert.equal(init.method, "PUT"); saved = JSON.parse(init.body);
  };
  assert.deepEqual(await saveLearningSelection(api, "full-stack", { firstName: " Ada ", lastName: " Lovelace ", username: " Ada_1 " }), { activePath: "full-stack", enrolledPaths: ["full-stack"] });
  assert.deepEqual(saved, { ...current, displayName: "Ada Lovelace", username: "ada_1" });
});

test("fallback does not hide authentication or server failures, or failed profile saves", async () => {
  for (const status of [401, 403, 500]) {
    const failure = Object.assign(new Error("Request failed"), { status });
    const api = async () => { throw failure; };
    await assert.rejects(loadLearningSelection(api), error => error === failure);
    await assert.rejects(saveLearningSelection(api, "full-stack"), error => error === failure);
  }
  const failure = new Error("Profile could not be saved");
  const api = async path => { if (path === "/api/me/learning-paths") throw { status: 404 }; throw failure; };
  await assert.rejects(saveLearningSelection(api, "full-stack", { firstName: "Ada", lastName: "Lovelace", username: "ada" }), error => error === failure);
});

test("unreleased curricula cannot be selected through compatibility mode", async () => {
  await assert.rejects(saveLearningSelection(async () => { assert.fail("must not call API"); }, "javascript"), /coming soon/);
  await assert.rejects(saveLearningSelection(async () => { assert.fail("must not call API"); }, "typescript"), /coming soon/);
});

test("signup always opens course selection; login preserves safe internal destinations", () => {
  assert.equal(authDestination("sign-up", "/tasks/hello"), "/learn");
  assert.equal(authDestination("sign-in", null), "/dashboard");
  assert.equal(authDestination("sign-in", "/tasks/hello"), "/tasks/hello");
  for (const unsafe of ["https://elsewhere.example", "//elsewhere.example", "/\\elsewhere.example"]) assert.equal(authDestination("sign-in", unsafe), "/dashboard");
  assert.equal(signupCallbackURL("https://gauntlex.vercel.app"), "https://gauntlex.vercel.app/learn");
});

test("Gauntlex Core, Python, and Shell remain open while TypeScript is paused", () => {
  assert.equal(learningPaths[0].id, "full-stack");
  assert.equal(learningPaths[0].available, true);
  assert.equal(new Set(learningPaths.map(path => path.id)).size, learningPaths.length);
  for (const path of learningPaths) {
    assert.equal(Object.hasOwn(path, "lessons"), false);
    assert.equal(findLearningPath(path.id), path);
  }
  assert.equal(findLearningPath("typescript")?.available, false);
  assert.equal(findLearningPath("python")?.available, true);
  assert.equal(findLearningPath("shell")?.available, true);
  assert.equal(learningPathDestination("typescript"), "/learn");
  assert.equal(learningPathDestination("python"), "/curriculum");
  for (const path of learningPaths.filter(path => !path.available)) assert.equal(learningPathDestination(path.id), "/learn");
  assert.equal(learningPathDestination("full-stack"), "/dashboard");
  assert.equal(findLearningPath("unknown"), undefined);
});

test("signup profile survives the OAuth round trip but expires and rejects corrupt data", () => {
  const original = globalThis.sessionStorage;
  let raw;
  globalThis.sessionStorage = { getItem: key => { assert.equal(key, SIGNUP_DRAFT_KEY); return raw; } };
  try {
    const draft = { firstName: "Ada", lastName: "Lovelace", username: "ada", createdAt: Date.now() };
    raw = JSON.stringify(draft); assert.deepEqual(readSignupDraft(), draft);
    raw = JSON.stringify({ ...draft, createdAt: Date.now() - 86400001 }); assert.equal(readSignupDraft(), null);
    raw = JSON.stringify({ ...draft, createdAt: Date.now() + 100000 }); assert.equal(readSignupDraft(), null);
    raw = "{"; assert.equal(readSignupDraft(), null);
    raw = JSON.stringify({ ...draft, firstName: 42 }); assert.equal(readSignupDraft(), null);
  } finally { globalThis.sessionStorage = original; }
});

test("email verification in a new tab recovers only the matching signup profile", () => {
  const originalSession = globalThis.sessionStorage;
  const originalLocal = globalThis.localStorage;
  const draft = { firstName: "Ada", lastName: "Lovelace", username: "ada", email: "ada@example.com", createdAt: Date.now() };
  globalThis.sessionStorage = { getItem: () => null };
  globalThis.localStorage = { getItem: key => key === `${SIGNUP_DRAFT_KEY}:ada@example.com` ? JSON.stringify(draft) : null };
  try {
    assert.deepEqual(readSignupDraft("ADA@example.com"), draft);
    assert.equal(readSignupDraft("other@example.com"), null);
  } finally { globalThis.sessionStorage = originalSession; globalThis.localStorage = originalLocal; }
});

test("landing experiment trims names and handles blank input", () => {
  assert.equal(experimentGreeting("  Gauntlex  ", false), "Hello, Gauntlex!");
  assert.equal(experimentGreeting("   ", false), "Hello, world!");
});
test("landing experiment uppercase transforms text without interpreting code", () => {
  assert.equal(experimentGreeting("Gauntlex", true), "HELLO, GAUNTLEX!");
  assert.equal(experimentGreeting("<script>", false), "Hello, <script>!");
});
const base = { id: "note-1", title: "Pointers", content: "saved", folder: "Go", starred: false, createdAt: "2026-10-14", updatedAt: "2026-10-14" };

test("dirty notes survive a successful reload of older server contents", () => {
  const dirty = { ...base, content: "offline edit", dirty: true };
  assert.deepEqual(mergeNotebookNotes([dirty], [base]), [dirty]);
});
test("new local drafts survive reload without duplicating confirmed server notes", () => {
  const draft = { ...base, id: "local-1" };
  assert.deepEqual(mergeNotebookNotes([draft, base], [base]), [draft, base]);
});
test("clean notes take the latest server version", () => {
  const latest = { ...base, content: "new server content" };
  assert.deepEqual(mergeNotebookNotes([base], [latest]), [latest]);
});
test("confirmed save clears dirty flag", () => {
  const draft = { ...base, id: "local-1", dirty: true };
  assert.deepEqual(reconcileSavedNote([draft], draft, base), [{ ...base, dirty: false }]);
});
test("edits typed during a save are retained with server ID", () => {
  const sent = { ...base, id: "local-1", dirty: true };
  const typed = { ...sent, content: "typed while saving" };
  assert.deepEqual(reconcileSavedNote([typed], sent, base), [{ ...typed, id: base.id, dirty: true }]);
});
test("saving one note never overwrites another note", () => {
  const other = { ...base, id: "note-2", content: "other" };
  const next = reconcileSavedNote([base, other], base, { ...base, content: "updated" });
  assert.equal(next[1], other);
});
test("menu opens above a trigger near the bottom of a phone", () => {
  const rect = { top: 730, bottom: 770, left: 200, right: 350, width: 150 };
  const position = menuPosition(rect, { width: 390, height: 844 }, 20, "right");
  assert.ok(position.top + position.maxHeight < rect.top);
  assert.ok(position.left >= 12);
  assert.ok(position.left + position.width <= 378);
});
test("menu stays within narrow viewport edges", () => {
  const position = menuPosition({ top: 100, bottom: 140, left: 250, right: 315, width: 65 }, { width: 320, height: 640 }, 8, "left");
  assert.ok(position.left + position.width <= 308);
  assert.equal(position.top, 146);
});
test("small menu opens below and keeps trigger width", () => {
  const position = menuPosition({ top: 100, bottom: 140, left: 20, right: 330, width: 310 }, { width: 1280, height: 900 }, 2, "left");
  assert.equal(position.width, 310);
  assert.equal(position.left, 20);
  assert.equal(position.top, 146);
});

test("hero preview only plays while visible and not interrupted", () => {
  const active = { playing: true, visible: true, pageVisible: true, focused: false, reduced: false };
  assert.equal(previewCanPlay(active), true);
  for (const change of [{ playing: false }, { visible: false }, { pageVisible: false }, { focused: true }, { reduced: true }]) {
    assert.equal(previewCanPlay({ ...active, ...change }), false);
  }
});
test("hero chapters wrap with arrow keys", () => {
  assert.equal(previewKeyboardChapter("ArrowRight", 2, 3), 0);
  assert.equal(previewKeyboardChapter("ArrowLeft", 0, 3), 2);
  assert.equal(previewKeyboardChapter("ArrowRight", 0, 3), 1);
});
test("guide markdown keeps fenced code as a complete block", () => {
  const html = markdownToHtml("Let's walk through this.\n```go\npackage main\nfunc main() {}\n```\nEvery runnable file starts here.");
  assert.match(html, /<pre><code>package main/);
  assert.match(html, /Every runnable file starts here/);
  assert.equal(html.includes("```"), false);
});
test("share preview metadata uses absolute image URLs", () => {
  assert.equal(siteUrl("https://gauntlex.vercel.app"), "https://gauntlex.vercel.app");
  assert.equal(absoluteAsset("/og-image.png", "https://gauntlex.vercel.app"), "https://gauntlex.vercel.app/og-image.png");
  assert.equal(sharePreview.twitterCard, "summary_large_image");
  assert.equal(sharePreview.imageWidth, 1200);
});
test("API base URLs without a protocol are treated as https origins", () => {
  assert.equal(resolveApiBaseUrl("gauntlex-api.example.nip.io"), "https://gauntlex-api.example.nip.io");
  assert.equal(resolveApiBaseUrl("https://api.example.com/"), "https://api.example.com");
  assert.equal(resolveApiBaseUrl("http://localhost:8080"), "http://localhost:8080");
  assert.equal(resolveApiBaseUrl(""), "http://localhost:8080");
});
test("hero chapters support Home and End without stealing other keys", () => {
  assert.equal(previewKeyboardChapter("Home", 2, 3), 0);
  assert.equal(previewKeyboardChapter("End", 0, 3), 2);
  assert.equal(previewKeyboardChapter("Tab", 0, 3), null);
  assert.equal(previewKeyboardChapter("Escape", 0, 3), null);
  assert.equal(previewKeyboardChapter("ArrowRight", 0, 0), null);
});

const { accountStorageKey, accountKeys } = await load("../src/lib/accountStorage.ts");
test("curriculum and settings storage cannot be reassigned between accounts",()=>{
  const a=accountStorageKey("one","task-note","hello");
  const b=accountStorageKey("two","task-note","hello");
  const settings=accountStorageKey("one","settings");
  const legacy="gauntlex-notes-hello";
  const keys=[a,b,settings,legacy];
  const storage={length:keys.length,key:index=>keys[index]??null};
  assert.notEqual(a,b);
  assert.deepEqual(accountKeys(storage,"one","task-note"),[a]);
  assert.deepEqual(accountKeys(storage,"one"),[a,settings]);
  assert.deepEqual(accountKeys(storage,"other"),[]);
  assert.notEqual(accountStorageKey("a:b","task-file","hello"),accountStorageKey("a","b","task-file","hello"));
});


test("Render cold starts and audit requests have bounded appropriate deadlines",()=>{
 const render="https://gauntlex-np5w.onrender.com", now=700_000;
 assert.equal(requestTimeoutMs("/api/signup/username-availability","POST",render,now,0),75_000);
 assert.equal(requestTimeoutMs("/api/me/profile","GET",render,now,now-1000),15_000);
 assert.equal(requestTimeoutMs("/api/me/export","GET",render,now,now-1000),60_000);
 assert.equal(requestTimeoutMs("/api/audit-sessions/a/answers","POST",render,now,now-1000),60_000);
 assert.equal(requestTimeoutMs("/api/courses/typescript/units/one/complete","POST",render,now,0),100_000);
 assert.equal(requestTimeoutMs("/api/me/profile","GET","https://gauntlex-api.example",now,0),15_000);
});


test("unavailable self-service account deletion does not issue a destructive request", async () => {
  const settings = await readFile(new URL("../src/pages/SettingsPage.tsx", import.meta.url), "utf8");
  const auth = await readFile(new URL("../src/lib/auth.tsx", import.meta.url), "utf8");
  assert.match(settings, /Self-service account deletion is temporarily unavailable/);
  assert.match(settings, /Contact the Gauntlex administrator for complete removal/);
  assert.doesNotMatch(settings, /api\("\/api\/me",\s*\{\s*method:\s*"DELETE"/);
  assert.doesNotMatch(auth, /authClient\.deleteUser\(/);
  assert.match(settings, /api\("\/api\/me\/progress\/reset"/);
  assert.match(settings, /"\/api\/me\/export"/);
});
