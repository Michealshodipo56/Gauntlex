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
binary="$root/bin/server"
revision="$root/deployed-revision"
go="$root/releases/go1.26.3-linux-arm64/bin/go"
backup="$root/backups/playground-$(date -u +%Y%m%dT%H%M%SZ)-$target"
[[ "$(systemctl show -P WorkingDirectory "$backend")" == "$root" ]]
[[ "$(systemctl show -P WorkingDirectory "$worker")" == "$worker_dir" ]]
systemctl cat "$backend" | grep -Fxq "ExecStart=$binary"
systemctl cat "$worker" | grep -Fxq 'ExecStart=/usr/bin/npm start'
systemctl is-active --quiet "$backend"
systemctl is-active --quiet "$worker"
[[ -f "$revision" && "$(cat "$revision")" == "$prior" ]] || { echo "Deployed revision differs from expected; no files changed."; exit 2; }
[[ -x "$go" && -x "$binary" && -f "$worker_dir/src/server.mjs" && -d "$worker_dir/node_modules/e2b" ]]
exec 9>"$root/releases/backend-deploy.lock"
flock -n 9 || { echo "Another Gauntlex deployment is running."; exit 2; }
[[ "$(cat "$revision")" == "$prior" ]]
work="$(mktemp -d "$root/releases/.playground.XXXXXX")"
swapped=0
cleanup() {
  status=$?
  trap - EXIT
  if (( swapped )); then
    echo "Playground verification failed; restoring the previous Gauntlex API and worker." >&2
    install -m 0755 "$backup/server" "$binary.restore" && mv -f "$binary.restore" "$binary"
    install -m 0644 "$backup/server.mjs" "$worker_dir/src/server.mjs.restore" && mv -f "$worker_dir/src/server.mjs.restore" "$worker_dir/src/server.mjs"
    if [[ -f "$backup/playground.mjs" ]]; then
      install -m 0644 "$backup/playground.mjs" "$worker_dir/src/playground.mjs.restore" && mv -f "$worker_dir/src/playground.mjs.restore" "$worker_dir/src/playground.mjs"
    else
      rm -f "$worker_dir/src/playground.mjs"
    fi
    systemctl restart "$worker" || true
    systemctl restart "$backend" || true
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
if git -C "$work" diff --name-only "$prior" "$target" -- backend e2b-worker | grep -Ev '^(backend/internal/(httpserver/(server|playground_terminal|playground_guest|playground_guest_test|playground_rooms|playground_rooms_test)\.go|sandbox/remote_runner\.go|store/playground_rooms(_integration_test)?\.go)|backend/migrations/0014_playground_rooms\.sql|e2b-worker/(src/(server|playground)\.mjs|test/playground\.test\.mjs|README\.md))$'; then
  echo "The release includes unrelated backend changes; no files changed." >&2
  exit 2
fi
backend_pid="$(systemctl show -P MainPID "$backend")"
migration_dir="$(node -e 'const fs=require("node:fs"); const env=fs.readFileSync("/proc/"+process.argv[1]+"/environ","utf8").split("\0"); const field=env.find(x=>x.startsWith("MIGRATIONS_PATH=")); console.log(field?.slice("MIGRATIONS_PATH=".length)||"migrations");' "$backend_pid")"
[[ "$migration_dir" = /* ]] || migration_dir="$root/$migration_dir"
migration_dir="$(realpath -e "$migration_dir")"
[[ -d "$migration_dir" && -f "$migration_dir/0001_init.sql" && -f "$migration_dir/0013_shell_course.sql" ]] || {
  echo "Could not verify the service's existing Gauntlex migration folder." >&2; exit 2;
}
migration="$migration_dir/0014_playground_rooms.sql"
if [[ -e "$migration" ]] && ! cmp -s "$migration" "$work/backend/migrations/0014_playground_rooms.sql"; then
  echo "The collaboration migration path already contains a different file; no files changed." >&2; exit 2;
fi
[[ "$(sha256sum "$worker_dir/src/server.mjs" | cut -d' ' -f1)" == "$(git -C "$work" show "$prior:e2b-worker/src/server.mjs" | sha256sum | cut -d' ' -f1)" ]] || {
  echo "The installed worker server differs from the reviewed source; no files changed." >&2; exit 2;
}
[[ -f "$worker_dir/src/playground.mjs" && "$(sha256sum "$worker_dir/src/playground.mjs" | cut -d' ' -f1)" == "$(git -C "$work" show "$prior:e2b-worker/src/playground.mjs" | sha256sum | cut -d' ' -f1)" ]] || { echo "The installed terminal worker differs from the reviewed source; no files changed." >&2; exit 2; }
node --check "$work/e2b-worker/src/server.mjs"
node --check "$work/e2b-worker/src/playground.mjs"
(cd "$work/backend" && GOTOOLCHAIN=local CGO_ENABLED=0 "$go" build -trimpath -o "$work/server" ./cmd/server)
mkdir -p "$backup"
cp -p "$binary" "$backup/server"
cp -p "$worker_dir/src/server.mjs" "$backup/server.mjs"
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
for file in server.mjs playground.mjs; do
  install -m 0644 "$work/e2b-worker/src/$file" "$worker_dir/src/$file.next"
  mv -f "$worker_dir/src/$file.next" "$worker_dir/src/$file"
done
systemctl restart "$worker"
live http://127.0.0.1:8090/health

# The migration is additive and non-destructive. Never drop a room table on rollback.
if [[ ! -f "$migration" ]]; then
  install -m 0644 "$work/backend/migrations/0014_playground_rooms.sql" "$migration.next"
  mv -f "$migration.next" "$migration"
fi
install -m 0755 "$work/server" "$binary.next"
mv -f "$binary.next" "$binary"
systemctl restart "$backend"
live http://127.0.0.1:8080/health
live https://gauntlex-api.145-241-223-113.nip.io/health
GAUNTLEX_PUBLIC_API="https://gauntlex-api.145-241-223-113.nip.io" node --input-type=module <<'JS'
import {randomBytes} from "node:crypto";
const root=process.env.GAUNTLEX_PUBLIC_API+"/api/playground";
function request(path,init={}){
  return fetch(root+path,{...init,signal:AbortSignal.timeout(28_000)});
}
const missing=await request("/rooms/"+randomBytes(32).toString("hex"));
if(missing.status!==404)throw Error("Invite lookup did not return the expected private 404.");
const refused=await request("/rooms",{method:"POST",headers:{"Content-Type":"application/json"},body:'{"dirs":[],"files":{}}'});
if(refused.status!==401)throw Error("Creating a collaboration room must require an account.");
const grant=await request("/guest",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});
if(!grant.ok)throw Error("Guest grant failed (HTTP "+grant.status+").");
const {token}=await grant.json();
const authorization={Authorization:"Bearer "+token,"Content-Type":"application/json"};
let id;
try{
  const open=await request("/guest/terminal",{method:"POST",headers:authorization,body:JSON.stringify({
    files:{"demo/main.js":'console.log("Gauntlex guest terminal OK")'},dirs:["demo"],cols:80,rows:24,command:"node ./demo/main.js"
  })});
  if(!open.ok)throw Error("Guest terminal failed to open (HTTP "+open.status+").");
  const session=await open.json();id=session.id;
  if(!id||!session.ran)throw Error("Guest Run did not start.");
  let cursor=0;
  let output="";
  for(let attempt=0;attempt<14;attempt++){
    const read=await request("/guest/terminal/"+id+"?cursor="+cursor+"&waitMs=900",{headers:authorization});
    if(!read.ok)throw Error("Guest terminal output failed (HTTP "+read.status+").");
    const packet=await read.json();
    cursor=packet.cursor;
    output+=Buffer.from(packet.data,"base64").toString();
    if(output.includes("Gauntlex guest terminal OK"))break;
    if(packet.closed)break;
  }
  if(!output.includes("Gauntlex guest terminal OK")||output.includes("node ./demo/main.js"))throw Error("Guest terminal did not return clean program output.");
  console.log("Verified: invite privacy and real guest code execution without a login.");
} finally {if(id)await request("/guest/terminal/"+id,{method:"DELETE",headers:authorization}).catch(()=>{});}
JS
printf '%s\n' "$target" > "$revision.next"
mv -f "$revision.next" "$revision"
swapped=0
echo "Gauntlex collaboration and guest terminals are live. Backend: $target"
echo "Process liveness and explicitly opted-in E2B release smoke completed."
