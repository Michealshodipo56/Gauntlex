import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// Runs every server-owned Shell check against its reference solution (must pass
// every check) and against the untouched starter (must fail). Usage:
//   node scripts/verify-shell-course.mjs [SH-001 SH-017 ...] [--keep]
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const courses = path.join(root, "backend/internal/courses");
const challenges = JSON.parse(fs.readFileSync(path.join(courses, "shell_challenges.json"), "utf8"));
const cases = JSON.parse(fs.readFileSync(path.join(courses, "testdata/shell_cases.json"), "utf8"));
const harness = fs.readFileSync(path.join(courses, "shell_harness.sh"), "utf8");
const wanted = process.argv.slice(2).filter((arg) => /^SH-\d+$/.test(arg));
const keep = process.argv.includes("--keep");

export function runCheck(slug, files, dirs = []) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "gx-verify-"));
  fs.mkdirSync(path.join(base, "learner"));
  fs.mkdirSync(path.join(base, "tests"));
  for (const dir of dirs) fs.mkdirSync(path.join(base, "learner", dir), { recursive: true });
  for (const file of files) {
    const target = path.join(base, "learner", file.path);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, file.content);
    fs.chmodSync(target, parseInt(file.mode, 8));
  }
  const challenge = challenges[slug];
  const script = `#!/usr/bin/env bash\nGX_DELIVERABLES='${challenge.deliverables.join(" ")}'\n. "$(dirname "$0")/lib.sh"\nfor d in $GX_DELIVERABLES; do [ -f "$GX_LEARNER/$d" ] || bad "$d exists"; done\n[ "$GX_FAIL" = 0 ] || { gx_finish; exit 1; }\n${challenge.check}\ngx_finish\n`;
  fs.writeFileSync(path.join(base, "tests/lib.sh"), harness);
  fs.writeFileSync(path.join(base, "tests/run.sh"), script);
  const started = Date.now();
  const result = spawnSync("bash", [path.join(base, "tests/run.sh")], { cwd: base, env: { ...process.env, GX_ROOT: base }, encoding: "utf8", timeout: 60000 });
  const out = `${result.stdout || ""}${result.stderr || ""}`;
  if (!keep) fs.rmSync(base, { recursive: true, force: true });
  return { code: result.status, out, ms: Date.now() - started };
}

let failures = 0;
for (const [slug, entry] of Object.entries(cases)) {
  const id = `SH-${slug.slice(6, 9)}`;
  if (wanted.length && !wanted.includes(id)) continue;
  if (entry.gated) { console.log(`GATED ${id}`); continue; }
  const reference = runCheck(slug, entry.reference);
  const starter = runCheck(slug, entry.starter.files, entry.starter.dirs);
  const problems = [];
  if (reference.code !== 0) problems.push(`reference fails:\n${reference.out}`);
  if (starter.code === 0) problems.push("starter passes every check");
  if (process.env.VERBOSE) console.log(`--- reference ${id}\n${reference.out}\n--- starter ${id}\n${starter.out}`);
  console.log(`${problems.length ? "BAD " : "ok  "} ${id}  reference ${reference.ms}ms  starter ${starter.ms}ms`);
  if (problems.length) { failures++; console.log(problems.join("\n")); }
}
if (failures) { console.error(`${failures} task(s) failed verification`); process.exit(1); }
