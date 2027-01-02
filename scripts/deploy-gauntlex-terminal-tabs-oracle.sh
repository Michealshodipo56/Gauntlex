#!/usr/bin/env bash
# Updates only the two existing Gauntlex services; no dependencies, schemas, or secrets are changed.
set -Eeuo pipefail
umask 077
# This reviewed worker release may allocate metered E2B compute.
[[ "${GAUNTLEX_VERIFY_E2B:-}" == "1" ]] || {
  echo "Confirm the E2B allowance/cost and set GAUNTLEX_VERIFY_E2B=1 before this worker release. No changes made." >&2
  exit 2
}
[[ "$(id -u)" == 0 && "$(uname -m)" == aarch64 ]] || { echo "Run on the existing Gauntlex ARM64 host as root."; exit 2; }
target="${1:-}"
prior="${2:-}"
[[ "$target" =~ ^[0-9a-f]{40}$ && "$prior" =~ ^[0-9a-f]{40}$ ]] || { echo "Pass the new and currently deployed full commit IDs."; exit 2; }
root=/opt/gauntlex
backend=gauntlex-backend.service
worker=gauntlex-e2b-worker.service
worker_dir="$root/e2b-worker"
revision="$root/deployed-revision"
backup="$root/backups/playground-$(date -u +%Y%m%dT%H%M%SZ)-$target"
[[ "$(systemctl show -P WorkingDirectory "$backend")" == "$root" ]]
[[ "$(systemctl show -P WorkingDirectory "$worker")" == "$worker_dir" ]]
systemctl cat "$worker" | grep -Fxq 'ExecStart=/usr/bin/npm start'
systemctl is-active --quiet "$backend"
systemctl is-active --quiet "$worker"
[[ -f "$revision" && "$(cat "$revision")" == "$prior" ]] || { echo "Deployed revision differs from expected; no files changed."; exit 2; }
[[ -f "$worker_dir/src/server.mjs" && -d "$worker_dir/node_modules/e2b" ]]
exec 9>"$root/releases/backend-deploy.lock"
flock -n 9 || { echo "Another Gauntlex deployment is running."; exit 2; }
[[ "$(cat "$revision")" == "$prior" ]]
work="$(mktemp -d "$root/releases/.playground.XXXXXX")"
swapped=0
cleanup() {
  status=$?
  trap - EXIT
  if (( swapped )); then
    echo "Playground verification failed; restoring the previous Gauntlex worker." >&2
    if [[ -f "$backup/playground.mjs" ]]; then
      install -m 0644 "$backup/playground.mjs" "$worker_dir/src/playground.mjs.restore" && mv -f "$worker_dir/src/playground.mjs.restore" "$worker_dir/src/playground.mjs"
    else
      rm -f "$worker_dir/src/playground.mjs"
    fi
    systemctl restart "$worker" || true
  fi
  rm -rf -- "$work"
  exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
trap 'exit 129' HUP

git -C "$work" init --quiet
git -C "$work" remote add origin https://github.com/Michealshodipo56/Gauntlex.git
git -C "$work" fetch --quiet --no-tags --depth=1 origin "$target" "$prior"
git -C "$work" checkout --quiet --detach "$target"
[[ "$(git -C "$work" rev-parse HEAD)" == "$target" ]]
[[ "$(git -C "$work" rev-parse "$prior:backend")" == "$(git -C "$work" rev-parse "$target:backend")" ]] || {
  echo "The API source differs from the deployed revision. No files changed." >&2; exit 2;
}
if git -C "$work" diff --name-only "$prior" "$target" -- e2b-worker | grep -Ev '^e2b-worker/(src/playground\.mjs|test/playground\.test\.mjs|README\.md)$'; then
  echo "The release includes unrelated worker changes. No files changed." >&2; exit 2;
fi
[[ "$(sha256sum "$worker_dir/src/server.mjs" | cut -d' ' -f1)" == "$(git -C "$work" show "$prior:e2b-worker/src/server.mjs" | sha256sum | cut -d' ' -f1)" ]] || {
  echo "The installed worker server differs from the reviewed source; no files changed." >&2; exit 2;
}
[[ -f "$worker_dir/src/playground.mjs" && "$(sha256sum "$worker_dir/src/playground.mjs" | cut -d' ' -f1)" == "$(git -C "$work" show "$prior:e2b-worker/src/playground.mjs" | sha256sum | cut -d' ' -f1)" ]] || { echo "The installed terminal worker differs from the reviewed source; no files changed." >&2; exit 2; }
node --check "$work/e2b-worker/src/playground.mjs"
mkdir -p "$backup"
if [[ -f "$worker_dir/src/playground.mjs" ]]; then cp -p "$worker_dir/src/playground.mjs" "$backup/playground.mjs"; fi
cp -p "$revision" "$backup/deployed-revision"
live() {
  local url="$1"
  for attempt in {1..18}; do
    if curl -fs --max-time 5 "$url" >/dev/null; then return 0; fi
    sleep 2
  done
  echo "Liveness failed: $url" >&2
  return 1
}
swapped=1
install -m 0644 "$work/e2b-worker/src/playground.mjs" "$worker_dir/src/playground.mjs.next"
mv -f "$worker_dir/src/playground.mjs.next" "$worker_dir/src/playground.mjs"
systemctl restart "$worker"
live http://127.0.0.1:8090/health

# Use the worker's existing local token without printing it or persisting it.
worker_pid="$(systemctl show -P MainPID "$worker")"
# systemd may track npm as MainPID; npm and its Node child inherit the same worker token.
GAUNTLEX_WORKER_PID="$worker_pid" node --input-type=module <<'JS'
import fs from "node:fs";
import {randomBytes} from "node:crypto";
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const prefix = "EXECUTION_SERVICE_TOKEN=";
const token = fs.readFileSync("/proc/" + process.env.GAUNTLEX_WORKER_PID + "/environ","utf8").split("\0").find(e => e.startsWith(prefix))?.slice(prefix.length);
if (!token) throw Error("Worker authentication could not be verified");
const owner = randomBytes(32).toString("hex");
async function send(data) {
  const response = await fetch("http://127.0.0.1:8090/playground-terminal", {
    method:"POST", headers: {Authorization:"Bearer " + token, "Content-Type":"application/json"},
    body:JSON.stringify({owner,...data}), signal:AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw Error("PTY " + data.action + " failed (HTTP " + response.status + ")");
  return response.json();
}
let id = "", cursor = 0, output = "";
async function consumeUntil(marker) {
  const started = Date.now();
  while (Date.now() - started < 10_000) {
    const next = await send({id,action:"read",cursor,waitMs:900});
    if (!next.longPoll) throw Error("The worker did not enable low-latency output reads.");
    cursor = next.cursor;
    output += Buffer.from(next.data,"base64").toString();
    if (/user@e2b:|\/tmp\/gauntlex-run\./.test(output)) throw Error("The terminal exposed an internal shell prompt.");
    if (output.includes(marker)) return;
    if (next.closed) break;
    await wait(320);
  }
  throw Error("No expected interactive terminal output.");
}
try {
  ({id} = await send({action:"open",cols:80,rows:24,dirs:["demo"],files:{"demo/check.py": 'name = input("Gauntlex input? ")\nprint("Live terminal OK:", name)\n'}}));
  await send({id,action:"write",data:Buffer.from("python3 -u demo/check.py\r").toString("base64")});
  await consumeUntil("Gauntlex input?");
  await send({id,action:"write",data:Buffer.from("Ada\r").toString("base64")});
  await consumeUntil("Live terminal OK: Ada");
  await send({id,action:"restart",cols:80,rows:24,dirs:["demo"],files:{"demo/check.py": 'name = input("Second run input? ")\nprint("Updated files OK:", name)\n'},command:"python3 -u demo/check.py"});
  await consumeUntil("Second run input?");
  await send({id,action:"write",data:Buffer.from("Grace\r").toString("base64")});
  await consumeUntil("Updated files OK: Grace");
  await send({id,action:"restart",cols:80,rows:24,dirs:["demo"],files:{"demo/check.py": 'name = input("Third run input? ")\nprint("Third run OK:", name)\n'},command:"python3 -u demo/check.py"});
  await consumeUntil("Third run input?");
  const extra = await send({action:"open",cols:80,rows:24,dirs:[],files:{}});
  try {
    if (extra.id === id) throw Error("New tab did not get an independent terminal.");
    await send({id:extra.id,action:"write",data:Buffer.from("printf '%s %s\\n' 'Second' 'tab OK'\r").toString("base64")});
    let extraCursor = 0, extraOutput = "";
    for (let n = 0; n < 12 && !extraOutput.includes("Second tab OK"); n++) {
      const next = await send({id:extra.id,action:"read",cursor:extraCursor,waitMs:900});
      extraCursor = next.cursor;
      extraOutput += Buffer.from(next.data,"base64").toString();
    }
    if (!extraOutput.includes("Second tab OK")) throw Error("Second terminal tab did not run its own command.");
  } finally { await send({id:extra.id,action:"close"}).catch(() => {}); }
  await send({id,action:"write",data:Buffer.from("Lin\r").toString("base64")});
  await consumeUntil("Third run OK: Lin");
  console.log("Verified: three runs in the same sandbox, shortened prompts, and two independent terminal tabs.");
} finally { if (id) await send({id,action:"close"}).catch(() => {}); }
JS

live http://127.0.0.1:8080/health
live https://gauntlex-api.145-241-223-113.nip.io/health
auth_status="$(curl -sS --max-time 10 -X PUT -o /dev/null -w '%{http_code}' https://gauntlex-api.145-241-223-113.nip.io/api/playground/terminal/00000000-0000-0000-0000-000000000000)"
[[ "$auth_status" == 401 ]]
printf '%s\n' "$target" > "$revision.next"
mv -f "$revision.next" "$revision"
swapped=0
echo "Gauntlex terminal tabs and rerun fix are live. Backend: $target"
echo "Process liveness and explicitly opted-in E2B release smoke completed."
