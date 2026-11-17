import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// Builds the Shell course from two sources:
//   shell-curriculum/   the authored, pinned instruction briefs (SH-001..SH-076)
//   shell-course/       Gauntlex's authored workspace layer: starter files,
//                       server-owned checks and reference solutions
// The curriculum ships neither starters nor tests, so this layer supplies them
// without altering the curriculum's order, requirements or examples.

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const courseRoot = path.join(root, "shell-curriculum");
const authoredRoot = path.join(root, "shell-course");
const revision = execFileSync("git", ["-c", `safe.directory=${courseRoot.replaceAll("\\", "/")}`, "-C", courseRoot, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
const cleanText = (value) => value.replace(/[`*_]/g, "").replace(/\s+/g, " ").trim();
const titleCase = (slug) => slug.split("-").map((word, index) => (index > 0 && word === "and" ? word : word[0].toUpperCase() + word.slice(1))).join(" ");
const read = (file) => fs.readFileSync(file, "utf8").replaceAll("\r\n", "\n");

// Module order is the order in which the curriculum README lists its directories.
const readme = read(path.join(courseRoot, "README.md"));
const moduleDirs = [...readme.matchAll(/`exercises\/([a-z-]+)\/`: (SH-\d+) through (SH-\d+)/g)].map((match) => ({ dir: match[1], first: Number(match[2].slice(3)), last: Number(match[3].slice(3)) }));
if (moduleDirs.length !== 7) throw new Error("Expected the curriculum README to list 7 exercise directories.");

// ---- authored workspace layer ------------------------------------------------
function parseTasks() {
  const tasks = new Map();
  for (const file of fs.readdirSync(path.join(authoredRoot, "tasks")).sort()) {
    if (!file.endsWith(".tasks")) continue;
    let task = null;
    let section = null;
    const finish = () => {
      if (section) section.body = section.lines.join("\n").replace(/\s+$/, "") + "\n";
      section = null;
    };
    for (const line of read(path.join(authoredRoot, "tasks", file)).split("\n")) {
      const start = line.match(/^=== (SH-\d{3})$/);
      if (start) {
        finish();
        if (tasks.has(start[1])) throw new Error(`Duplicate authored task ${start[1]}`);
        task = { id: start[1], file, contract: "", files: [], dirs: [], check: "", references: [], gate: "" };
        tasks.set(task.id, task);
        continue;
      }
      const head = line.match(/^--- (contract|check|gate|file|dir|reference)(?: (.+))?$/);
      if (head && task) {
        finish();
        section = { kind: head[1], args: (head[2] || "").trim().split(/\s+/).filter(Boolean), lines: [] };
        task.sections = task.sections || [];
        task.sections.push(section);
        continue;
      }
      if (section) section.lines.push(line);
    }
    finish();
  }
  for (const task of tasks.values()) {
    for (const section of task.sections || []) {
      const [name, mode] = section.args;
      if (section.kind === "contract") task.contract = section.body.trim();
      else if (section.kind === "check") task.check = section.body;
      else if (section.kind === "gate") task.gate = section.body.trim();
      else if (section.kind === "dir") task.dirs.push(name);
      else if (section.kind === "file") task.files.push({ path: name, mode: mode || "644", content: section.body });
      else if (section.kind === "reference") task.references.push({ path: name, mode: mode || "644", content: section.body });
    }
    delete task.sections;
  }
  return tasks;
}

// Development aid while authoring: skip exercises that have no workspace yet.
const partial = process.argv.includes("--partial");
const authored = parseTasks();
const modules = [];
const units = [];
const challenges = {};
const cases = {};
const content = {};

for (const [index, mod] of moduleDirs.entries()) {
  const dir = path.join(courseRoot, "exercises", mod.dir);
  const files = fs.readdirSync(dir).filter((name) => /^SH-\d{3}-.+\.md$/.test(name)).sort();
  const expectedCount = mod.last - mod.first + 1;
  if (files.length !== expectedCount) throw new Error(`${mod.dir}: expected ${expectedCount} exercises, found ${files.length}`);
  for (const [offset, file] of files.entries()) {
    const id = file.slice(0, 6);
    const order = Number(id.slice(3));
    if (order !== mod.first + offset) throw new Error(`${file} is out of order`);
    const slug = `shell-${id.slice(3)}-${file.slice(7, -3)}`;
    let source = read(path.join(dir, file));
    // SH-028's source has a pasted copy of its own header where `$$` belongs.
    source = source.replace(/`# SH-028 — Environment Inspector\n\n\*\*Description\*\*\n\nPrint the current user, home directory, and shell process ID with labels\.\n, and/, "`$$$$`, and");
    // Strip section dividers and the curriculum's agent-facing integration notes.
    const dividerAt = source.search(/^---\s*$/m);
    const brief = (dividerAt === -1 ? source : source.slice(0, dividerAt)).replace(/\n{3,}/g, "\n\n").trim() + "\n";
    const title = brief.match(/^# SH-\d{3} — (.+)$/m)?.[1]?.trim();
    const description = brief.match(/\*\*Description\*\*\s*\n+([\s\S]*?)(?=\n\*\*Requirements\*\*)/)?.[1];
    if (!title || !description) throw new Error(`Missing title or description in ${file}`);
    if (brief.match(/^# SH-\d{3}/gm).length !== 1 || /\*\*Description\*\*[\s\S]*\*\*Description\*\*/.test(brief)) throw new Error(`${file} still contains duplicated or corrupted content`);
    for (const required of ["**Requirements**", "**Tips**", "**Example**"]) if (!brief.includes(required)) throw new Error(`${file} is missing ${required}`);

    const task = authored.get(id);
    if (!task) {
      if (partial) continue;
      throw new Error(`No authored workspace for ${id}`);
    }
    authored.delete(id);
    const gated = Boolean(task.gate);
    if (!task.contract) throw new Error(`${id}: missing contract`);
    if (!gated && (!task.check || !task.references.length)) throw new Error(`${id}: ungated tasks need a check and reference solution`);
    if (gated && task.check) throw new Error(`${id}: gated tasks must not carry a check`);
    const deliverables = task.references.map((entry) => entry.path);
    if (!gated && new Set(deliverables).size !== deliverables.length) throw new Error(`${id}: duplicate deliverables`);

    const starterFiles = [...task.files];
    for (const name of deliverables) {
      if (starterFiles.some((entry) => entry.path === name)) continue;
      if (!name.endsWith(".sh")) throw new Error(`${id}: ${name} needs an explicit starter file`);
      const mode = task.references.find((entry) => entry.path === name)?.mode === "755" ? "755" : "644";
      starterFiles.push({ path: name, mode, content: `#!/usr/bin/env bash\n# ${id} — ${title}\n# Write your solution below.\n` });
    }
    for (const entry of [...starterFiles, ...task.references]) {
      if (!/^[A-Za-z0-9._-][A-Za-z0-9._ /-]*$/.test(entry.path) || entry.path.includes("..") || entry.path.startsWith("/") || entry.path.endsWith("/")) throw new Error(`${id}: unsafe path ${entry.path}`);
      if (!/^[0-7]{3,4}$/.test(entry.mode)) throw new Error(`${id}: invalid mode for ${entry.path}`);
    }
    for (const marker of [/^--- /m, /^=== /m]) if (marker.test(task.check)) throw new Error(`${id}: check contains a section marker`);

    units.push({
      id, slug, title, objective: cleanText(description), module: index + 1, moduleTitle: titleCase(mod.dir),
      order, source: "Gauntlex", sourceKind: "shell", taskType: "shell", taskId: id,
      prerequisites: order > 1 ? [`shell-${String(order - 1).padStart(3, "0")}`] : [],
      instructionPath: `exercises/${mod.dir}/${file}`,
      instructionUrl: `https://github.com/Michealshodipo56/shell-curriculum/blob/${revision}/exercises/${mod.dir}/${file}`,
      filename: deliverables[0] || starterFiles[0].path, deliverables, gated, gateReason: task.gate, external: false,
    });
    challenges[slug] = { brief, contract: task.contract, deliverables, check: gated ? "" : task.check, gated, gateReason: task.gate };
    content[slug] = {
      brief, contract: task.contract, deliverables,
      starter: { files: starterFiles.map(({ path: filePath, mode, content: body }) => ({ path: filePath, mode, content: body })), dirs: task.dirs },
    };
    cases[slug] = { starter: content[slug].starter, reference: gated ? [] : task.references, gated };
  }
  modules.push({ number: index + 1, title: titleCase(mod.dir), directory: mod.dir, first: mod.first, last: mod.last, entry_requirements: `Work through ${titleCase(mod.dir).toLowerCase()} in numeric order, SH-${String(mod.first).padStart(3, "0")} to SH-${String(mod.last).padStart(3, "0")}.` });
}
if (authored.size) throw new Error(`Authored workspaces without a curriculum exercise: ${[...authored.keys()].join(", ")}`);
if (!partial && (units.length !== 76 || units.some((unit, i) => unit.order !== i + 1))) throw new Error("Expected SH-001 through SH-076 in order.");
for (const [index, unit] of units.entries()) unit.prerequisites = index > 0 ? [units[index - 1].slug] : [];

const harness = read(path.join(authoredRoot, "harness", "lib.sh"));
const goUnit = (unit) => `\t{Slug: ${JSON.stringify(unit.slug)}, SourceID: ${JSON.stringify(unit.id)}, Title: ${JSON.stringify(unit.title)}, ModuleNumber: ${unit.module}, OrderIndex: ${unit.order}, SourceKind: "local", SourceURL: ${JSON.stringify(unit.instructionUrl)}, Gated: ${unit.gated}, GateReason: ${JSON.stringify(unit.gateReason)}},`;
const backendCatalog = `// Code generated by scripts/generate-shell-course.mjs; DO NOT EDIT.\n\npackage courses\n\ntype ShellCatalogUnit struct {\n\tSlug string\n\tSourceID string\n\tTitle string\n\tModuleNumber int\n\tOrderIndex int\n\tSourceKind string\n\tSourceURL string\n\tGated bool\n\tGateReason string\n}\n\nvar ShellCatalog = []ShellCatalogUnit{\n${units.map(goUnit).join("\n")}\n}\n\nvar ShellUnitSlugs = map[string]struct{}{\n${units.map((unit) => `\t${JSON.stringify(unit.slug)}: {},`).join("\n")}\n}\n\nvar ShellUnitOrder = []string{\n${units.map((unit) => `\t${JSON.stringify(unit.slug)},`).join("\n")}\n}\n`;
const frontendCatalog = `// Generated by scripts/generate-shell-course.mjs from the pinned shell-curriculum briefs.\n// Do not hand-edit. Update the curriculum submodule or shell-course/ and rerun the generator.\nexport const shellModules = ${JSON.stringify(modules, null, 2)} as const;\nexport const shellUnits = ${JSON.stringify(units, null, 2)} as const;\n`;
const frontendContent = `// Generated by scripts/generate-shell-course.mjs. Briefs and starter files are public;\n// checks and reference solutions never leave the server.\nexport interface ShellStarterFile { path: string; mode: string; content: string }\nexport interface ShellUnitContent { brief: string; contract: string; deliverables: string[]; starter: { files: ShellStarterFile[]; dirs: string[] } }\nexport const shellContent: Record<string, ShellUnitContent> = ${JSON.stringify(content, null, 2)};\n`;

const outputs = [
  ["frontend/src/generated/shellCurriculum.ts", frontendCatalog],
  ["frontend/src/generated/shellCurriculumContent.ts", frontendContent],
  ["backend/internal/courses/shell_catalog.go", backendCatalog],
  ["backend/internal/courses/shell_challenges.json", `${JSON.stringify(challenges, null, 2)}\n`],
  ["backend/internal/courses/shell_harness.sh", harness],
  ["backend/internal/courses/testdata/shell_cases.json", `${JSON.stringify(cases, null, 2)}\n`],
];
const checkOnly = process.argv.includes("--check");
for (const [relative, body] of outputs) {
  const target = path.join(root, relative);
  if (checkOnly) {
    if (!fs.existsSync(target) || fs.readFileSync(target, "utf8") !== body) {
      console.error(`${relative} is out of date. Run npm run shell-curriculum:generate.`);
      process.exitCode = 1;
    }
  } else {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, body);
  }
}
if (!process.exitCode) console.log(`${checkOnly ? "Verified" : "Generated"} ${units.length} Shell tasks across ${modules.length} modules (${units.filter((unit) => unit.gated).length} gated).`);
