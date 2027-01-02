#!/usr/bin/env bash
# Backend-only release for the signup username fix. No DB migration or worker restart.
set -Eeuo pipefail
umask 077
revision="${1:-}"
[[ "$revision" =~ ^[0-9a-f]{40}$ ]] || { echo "Pass the full reviewed commit SHA." >&2; exit 2; }
[[ "$(id -u)" == 0 && "$(uname -m)" == aarch64 ]] || { echo "Run as root on the Gauntlex Oracle ARM64 server." >&2; exit 2; }

root=/opt/gauntlex
service=gauntlex-backend.service
binary="$root/bin/server"
release="$root/releases/username-$revision"
toolchain="$root/releases/go1.26.3-linux-arm64/bin/go"
rollback="$root/backups/username-$(date -u +%Y%m%dT%H%M%SZ)-$revision"
api=https://gauntlex-api.145-241-223-113.nip.io
[[ "$(systemctl show -P WorkingDirectory "$service")" == "$root" ]]
systemctl cat "$service" | grep -Fxq "ExecStart=$binary"
systemctl is-active --quiet "$service"
[[ -x "$binary" && -f "$root/deployed-revision" && -x "$toolchain" ]] || {
  echo "Existing Gauntlex release metadata or pinned Go toolchain missing; no change made." >&2; exit 2;
}
mkdir -p "$root/releases" "$root/backups"
exec 9>"$root/releases/backend-deploy.lock"
flock -n 9 || { echo "A Gauntlex backend deployment is already running." >&2; exit 2; }
prior="$(cat "$root/deployed-revision")"
[[ "$prior" =~ ^[0-9a-f]{40}$ ]] || { echo "Unrecognized deployed revision; no change made." >&2; exit 2; }
[[ "$prior" != "$revision" ]] || { echo "Already deployed: $revision"; exit 0; }

working="$(mktemp -d "$root/releases/.username-work.XXXXXX")"
swapped=0
cleanup() {
  local code=$?
  trap - EXIT
  if (( swapped )); then
    echo "Verification failed. Restoring the previous Gauntlex backend." >&2
    install -m 0755 "$rollback/server" "$binary.restore"
    mv -f "$binary.restore" "$binary"
    systemctl restart "$service" || true
  fi
  rm -rf -- "$working"
  exit "$code"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

git -C "$working" init --quiet
git -C "$working" remote add origin https://github.com/Michealshodipo56/Gauntlex.git
git -C "$working" fetch --quiet --no-tags --depth=2 origin "$revision"
git -C "$working" fetch --quiet --no-tags --depth=1 origin "$prior"
[[ "$(git -C "$working" rev-parse "$prior:backend")" == "$(git -C "$working" rev-parse "$revision^:backend")" ]] || {
  echo "The live backend source differs from the reviewed parent. No files changed." >&2; exit 2;
}
git -C "$working" checkout --quiet --detach "$revision"
[[ "$(git -C "$working" rev-parse HEAD)" == "$revision" ]]
(cd "$working/backend" && GOTOOLCHAIN=local CGO_ENABLED=0 "$toolchain" build -trimpath -o "$working/server" ./cmd/server)
test -s "$working/server"
mkdir -p "$rollback"
cp -p "$binary" "$rollback/server"
cp -p "$root/deployed-revision" "$rollback/deployed-revision"
mkdir -p "$release"
install -m 0755 "$working/server" "$release/server"
install -m 0755 "$release/server" "$binary.next"
swapped=1
mv -f "$binary.next" "$binary"
systemctl restart "$service"
for attempt in {1..20}; do
  if curl --silent --fail --max-time 6 "$api/health" >/dev/null; then break; fi
  sleep 2
done
curl --silent --show-error --fail --max-time 10 "$api/health" >/dev/null
response="$(curl --silent --show-error --fail --max-time 10 -H 'Content-Type: application/json' -d '{"username":"gauntlex_deployment_probe"}' "$api/api/signup/username-availability")"
[[ "$response" =~ ^\{\"available\":(true|false)\}$ ]]
printf '%s\n' "$revision" > "$root/deployed-revision.next"
mv -f "$root/deployed-revision.next" "$root/deployed-revision"
swapped=0
printf 'Gauntlex signup username check is live. Backend: %s\n' "$revision"
echo "Process liveness verified; E2B provider execution is not automatically probed."
