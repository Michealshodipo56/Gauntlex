import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Runs every Shell check through the real isolated E2B worker code path, the
// same way the backend does: reference solutions must pass and untouched
// starters must fail. It needs E2B_API_KEY (and E2B_TEMPLATE_ID) and the
// worker's dependencies, so run it from the worker directory:
//   cd e2b-worker && set -a && . /etc/gauntlex-e2b-worker.env && set +a \
//     && node ../scripts/live-shell-sweep.mjs [SH-001 ...] [--concurrency=4]
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { createExecutor } = await import(path.join(root, "e2b-worker/src/execution.mjs"));
const courses = path.join(root, "backend/internal/courses");
const challenges = JSON.parse(fs.readFileSync(path.join(courses, "shell_challenges.json"), "utf8"));
const cases = JSON.parse(fs.readFileSync(path.join(courses, "testdata/shell_cases.json"), "utf8"));
const harness = fs.readFileSync(path.join(courses, "shell_harness.sh"), "utf8");
const wanted = process.argv.slice(2).filter((arg) => /^SH-\d+$/.test(arg));
const concurrency = Number((process.argv.find((arg) => arg.startsWith("--concurrency=")) || "--concurrency=3").split("=")[1]);

const execute = createExecutor({ apiKey: process.env.E2B_API_KEY, template: process.env.E2B_TEMPLATE_ID || "base" });

function request(slug, files) {
  const challenge = challenges[slug];
  const out = { language: "shellcourse", mode: "test", files: {}, modes: {} };
  for (const name of challenge.deliverables) {
    const file = files.find((entry) => entry.path === name) || { content: "", mode: "644" };
    out.files[`learner/${name}`] = file.content;
    out.modes[`learner/${name}`] = (parseInt(file.mode, 8) & 0o777).toString(8).padStart(3, "0");
  }
  out.files["tests/lib.sh"] = harness;
  out.files["tests/run.sh"] = `#!/usr/bin/env bash\nGX_DELIVERABLES='${challenge.deliverables.join(" ")}'\n. "$(dirname "$0")/lib.sh"\nfor d in $GX_DELIVERABLES; do [ -f "$GX_LEARNER/$d" ] || bad "$d exists"; done\n[ "$GX_FAIL" = 0 ] || { gx_finish; exit 1; }\n${challenge.check}\ngx_finish\n`;
  out.modes["tests/run.sh"] = "755";
  return out;
}

const verdict = (result) => {
  const lines = result.stdout.split("\n");
  const summary = lines.map((line) => /^(\d+) of (\d+) checks passed$/.exec(line)).find(Boolean);
  return result.exitCode === 0 && !result.timedOut && lines.some((line) => line.startsWith("PASS ")) && !lines.some((line) => line.startsWith("FAIL ")) && summary && summary[1] === summary[2] && summary[1] !== "0";
};

const jobs = Object.entries(cases).filter(([slug, entry]) => !entry.gated && (!wanted.length || wanted.includes(`SH-${slug.slice(6, 9)}`)));
let failures = 0;
let next = 0;
async function worker() {
  while (next < jobs.length) {
    const [slug, entry] = jobs[next++];
    const id = `SH-${slug.slice(6, 9)}`;
    const problems = [];
    let ms = 0;
    for (const [label, files, expectPass] of [["reference", entry.reference, true], ["starter", entry.starter.files, false]]) {
      const started = Date.now();
      try {
        const result = await execute(request(slug, files));
        ms += Date.now() - started;
        const passed = Boolean(verdict(result));
        if (passed !== expectPass) problems.push(`${label} ${passed ? "passed" : "failed"} (exit ${result.exitCode}${result.timedOut ? ", timed out" : ""}):\n${result.stdout}${result.stderr}`);
      } catch (error) {
        problems.push(`${label} errored: ${error.message}`);
      }
    }
    console.log(`${problems.length ? "BAD " : "ok  "} ${id}  ${ms}ms`);
    if (problems.length) {
      failures++;
      console.log(problems.join("\n"));
    }
  }
}
await Promise.all(Array.from({ length: concurrency }, worker));
if (failures) {
  console.error(`${failures} task(s) misbehaved in the live sandbox`);
  process.exit(1);
}
console.log(`all ${jobs.length} tasks behave correctly in the live sandbox`);
