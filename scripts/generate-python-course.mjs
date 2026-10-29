import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const courseRoot = path.join(root, "python-curriculum");
const orderPath = path.join(courseRoot, "CURRICULUM_ORDER.md");
const order = fs.readFileSync(orderPath, "utf8");

const sourcePattern = /^\d+\. \*\*(.+?)\*\* · (.+?) · (.+?) — \[(.+?)\]\((.+?)\)$/;
const modulePattern = /^## (\d+) · (.+)$/;
const modules = [];
const units = [];
let currentModule = null;
let currentSource = "";

const cleanText = (value) =>
  value
    .replace(/<[^>]+>/g, " ")
    .replace(/[`*_#>|[\]]/g, "")
    .replace(/\s+/g, " ")
    .trim();

function firstDescription(sourcePath, title) {
  const absolute = path.join(courseRoot, sourcePath);
  if (!fs.existsSync(absolute)) return `${title}.`;
  const content = fs.readFileSync(absolute, "utf8").replace(/^---[\s\S]*?---\s*/, "");
  if (sourcePath.endsWith(".py")) {
    const docstring = content.match(/^\s*(?:[rubf]*)(["']{3})([\s\S]*?)\1/i)?.[2];
    if (docstring) return cleanText(docstring).slice(0, 240);
    const comments = content.match(/^(?:\s*#.*\n?)+/)?.[0];
    if (comments) return cleanText(comments).slice(0, 240);
  }
  const paragraphs = content.split(/\n\s*\n/);
  for (const paragraph of paragraphs) {
    const value = cleanText(paragraph);
    if (
      value &&
      !/^https?:/i.test(value) &&
      !/^table of contents/i.test(value) &&
      !/^\[?source\]?$/i.test(value) &&
      value.toLowerCase() !== title.toLowerCase()
    ) {
      return value.slice(0, 240);
    }
  }
  return `${title}.`;
}

function sourceUrl(sourcePath) {
  const [repository, ...rest] = sourcePath.split("/");
  const relative = rest.join("/");
  const bases = {
    "30-Days-Of-Python": "https://github.com/Michealshodipo56/30-Days-Of-Python/blob/master",
    "C1-Code-Crunch-Convos": "https://github.com/Michealshodipo56/C1-Code-Crunch-Convos/blob/main",
    "learn.python": "https://github.com/Michealshodipo56/learn.python/blob/main",
    "python-curriculum": "https://github.com/exercism/python/blob/main",
  };
  return `${bases[repository] || "https://github.com/Michealshodipo56/python-curriculum/blob/main"}/${relative}`;
}

function nearbyPythonFile(sourcePath) {
  if (sourcePath.endsWith(".py") && !sourcePath.endsWith("_test.py")) return sourcePath;
  const absolute = path.join(courseRoot, sourcePath);
  let directory = path.dirname(absolute);
  if (sourcePath.includes("/.docs/")) directory = path.dirname(path.dirname(absolute));
  if (!fs.existsSync(directory)) return null;
  const preferred = ["exercise.py", "main.py", "app.py"];
  for (const filename of preferred) {
    const candidate = path.join(directory, filename);
    if (fs.existsSync(candidate)) return path.relative(courseRoot, candidate).replaceAll(path.sep, "/");
  }
  const candidate = fs
    .readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".py") && !entry.name.endsWith("_test.py") && !entry.name.startsWith("test_"))
    .map((entry) => entry.name)
    .sort()[0];
  return candidate
    ? path.relative(courseRoot, path.join(directory, candidate)).replaceAll(path.sep, "/")
    : null;
}

function nearbyTestFile(sourcePath) {
  const absolute = path.join(courseRoot, sourcePath);
  let directory = path.dirname(absolute);
  if (sourcePath.includes("/.docs/")) directory = path.dirname(path.dirname(absolute));
  if (!fs.existsSync(directory)) return null;
  const candidate = fs
    .readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && (entry.name.endsWith("_test.py") || entry.name.startsWith("test_")))
    .map((entry) => entry.name)
    .sort()[0];
  return candidate
    ? path.relative(courseRoot, path.join(directory, candidate)).replaceAll(path.sep, "/")
    : null;
}

const lines = order.split(/\r?\n/);
for (let index = 0; index < lines.length; index += 1) {
  const line = lines[index];
  const moduleMatch = line.match(modulePattern);
  if (moduleMatch) {
    const description = cleanText(lines[index + 2] || "");
    currentModule = {
      number: Number(moduleMatch[1]),
      title: cleanText(moduleMatch[2]),
      entry_requirements: description,
    };
    modules.push(currentModule);
    currentSource = "";
    continue;
  }
  if (line.startsWith("### ")) {
    currentSource = cleanText(line.slice(4));
    continue;
  }
  const sourceMatch = line.match(sourcePattern);
  if (!sourceMatch || !currentModule) continue;
  const [, title, kind, difficulty, , sourcePath] = sourceMatch;
  const orderIndex = units.length + 1;
  const localIndex = units.filter((unit) => unit.module === currentModule.number).length + 1;
  const stable = crypto.createHash("sha1").update(sourcePath).digest("hex").slice(0, 9);
  const titleSlug = cleanText(title)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 54);
  units.push({
    id: `P${currentModule.number}.${localIndex}`,
    slug: `python-${titleSlug || "unit"}-${stable}`,
    title: cleanText(title),
    objective: firstDescription(sourcePath, cleanText(title)),
    module: currentModule.number,
    moduleTitle: currentModule.title,
    entryRequirements: currentModule.entry_requirements,
    order: orderIndex,
    source: currentSource,
    sourceDifficulty: cleanText(difficulty),
    sourceKind: cleanText(kind),
    instructionPath: sourcePath,
    editablePath: nearbyPythonFile(sourcePath),
    testPath: nearbyTestFile(sourcePath),
    instructionUrl: sourceUrl(sourcePath),
    external: false,
  });
}

if (modules.length !== 18 || units.length !== 693) {
  throw new Error(`Expected 18 modules and 693 units, found ${modules.length} modules and ${units.length} units.`);
}

const frontend =
  `// Generated by scripts/generate-python-course.mjs from python-curriculum/CURRICULUM_ORDER.md.\n` +
  `// Do not hand-edit. Update the curriculum submodule and rerun the generator.\n` +
  `export const pythonModules = ${JSON.stringify(modules, null, 2)} as const;\n` +
  `export const pythonUnits = ${JSON.stringify(units, null, 2)} as const;\n`;

const backend =
  `// Code generated by scripts/generate-python-course.mjs; DO NOT EDIT.\n\n` +
  `package courses\n\n` +
  `var PythonUnitSlugs = map[string]struct{}{\n${units.map((unit) => `\t${JSON.stringify(unit.slug)}: {},`).join("\n")}\n}\n\n` +
  `var PythonUnitOrder = []string{\n${units.map((unit) => `\t${JSON.stringify(unit.slug)},`).join("\n")}\n}\n`;

const sql = (value) => `'${String(value ?? "").replaceAll("'", "''")}'`;
const rows = units
  .map(
    (unit) =>
      `(${sql("python")},${sql(unit.slug)},${sql(unit.id)},${sql(unit.title)},${unit.module},${unit.order},'local',${sql(unit.instructionUrl)})`,
  )
  .join(",\n");
const migration = `-- Python curriculum enrollment and independent progress.\n` +
  `ALTER TABLE user_learning_paths DROP CONSTRAINT IF EXISTS user_learning_paths_active_path_check;\n` +
  `ALTER TABLE user_learning_paths ADD CONSTRAINT user_learning_paths_active_path_check CHECK (active_path IN ('', 'full-stack', 'typescript', 'python'));\n\n` +
  `ALTER TABLE user_enrolled_paths DROP CONSTRAINT IF EXISTS user_enrolled_paths_path_id_check;\n` +
  `ALTER TABLE user_enrolled_paths ADD CONSTRAINT user_enrolled_paths_path_id_check CHECK (path_id IN ('full-stack','typescript','python'));\n\n` +
  `INSERT INTO course_units(course_id,slug,source_id,title,module_number,order_index,source_kind,source_url) VALUES\n${rows}\n` +
  `ON CONFLICT(course_id,slug) DO UPDATE SET source_id=EXCLUDED.source_id,title=EXCLUDED.title,module_number=EXCLUDED.module_number,order_index=EXCLUDED.order_index,source_kind=EXCLUDED.source_kind,source_url=EXCLUDED.source_url;\n`;

const catalogTest = `package courses\n\nimport "testing"\n\nfunc TestPythonCatalog(t *testing.T) {\n\tif len(PythonUnitOrder) != 693 || len(PythonUnitSlugs) != 693 {\n\t\tt.Fatalf("catalog size: order=%d set=%d", len(PythonUnitOrder), len(PythonUnitSlugs))\n\t}\n\tif PythonUnitOrder[0] != ${JSON.stringify(units[0].slug)} || PythonUnitOrder[len(PythonUnitOrder)-1] != ${JSON.stringify(units.at(-1).slug)} {\n\t\tt.Fatalf("unexpected sequence boundaries: %q … %q", PythonUnitOrder[0], PythonUnitOrder[len(PythonUnitOrder)-1])\n\t}\n}\n`;

const outputs = [
  ["frontend/src/generated/pythonCurriculum.ts", frontend],
  ["backend/internal/courses/python_catalog.go", backend],
  ["backend/internal/courses/python_catalog_test.go", catalogTest],
  ["backend/migrations/0009_python_curriculum.sql", migration],
];
const checkOnly = process.argv.includes("--check");
for (const [relative, content] of outputs) {
  const target = path.join(root, relative);
  if (checkOnly) {
    if (!fs.existsSync(target) || fs.readFileSync(target, "utf8") !== content) {
      console.error(`${relative} is out of date. Run npm run python-curriculum:generate.`);
      process.exitCode = 1;
    }
    continue;
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content);
}
if (!process.exitCode) {
  console.log(`${checkOnly ? "Verified" : "Generated"} ${units.length} Python units across ${modules.length} modules.`);
}
