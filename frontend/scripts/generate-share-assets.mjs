import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(root, "../public");
const template = path.resolve(root, "share-preview.html");
const output = path.resolve(publicDir, "og-image.png");

const chromeCandidates = [
  process.env.CHROME_BIN,
  "google-chrome",
  "google-chrome-stable",
  "chromium-browser",
  "chromium",
].filter(Boolean);

function findChrome() {
  for (const candidate of chromeCandidates) {
    const probe = spawnSync(candidate, ["--version"], { stdio: "ignore" });
    if (probe.status === 0) return candidate;
  }
  return null;
}

const chrome = findChrome();
if (!chrome) {
  console.error("No Chrome/Chromium binary found. Set CHROME_BIN or install google-chrome.");
  process.exit(1);
}

fs.mkdirSync(publicDir, { recursive: true });

const screenshot = spawnSync(
  chrome,
  [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    "--default-background-color=FF080B14",
    "--window-size=1200,630",
    `--screenshot=${output}`,
    `file://${template}`,
  ],
  { stdio: "inherit" },
);

if (screenshot.status !== 0) {
  process.exit(screenshot.status ?? 1);
}

if (!fs.existsSync(output)) {
  console.error(`Expected share image at ${output}`);
  process.exit(1);
}

console.log(`Wrote ${output}`);
