#!/usr/bin/env bash
# Run on the existing Oracle VM as root, with the reviewed merge commit SHA.
# This script owns only gauntlex-backend and gauntlex-e2b-worker.
set -Eeuo pipefail
umask 077
# This reviewed worker release may allocate metered E2B compute.
[[ "${GAUNTLEX_VERIFY_E2B:-}" == "1" ]] || {
  echo "Confirm the E2B allowance/cost and set GAUNTLEX_VERIFY_E2B=1 before this worker release. No changes made." >&2
  exit 2
}

revision="${1:-}"
expected_prior="${2:-}"
if [[ ! "$revision" =~ ^[0-9a-f]{40}$ || ! "$expected_prior" =~ ^[0-9a-f]{40}$ ]]; then
  echo "Usage: sudo bash deploy-gauntlex-oracle.sh <merged-commit> <expected-prior-commit>" >&2
  exit 2
fi

root=/opt/gauntlex
binary="$root/bin/server"
worker="$root/e2b-worker/src/execution.mjs"
release="$root/releases/$revision"
backup="$root/backups/$(date -u +%Y%m%dT%H%M%SZ)-$revision"
api_url=https://gauntlex-api.145-241-223-113.nip.io
modified=0
completed=0

check_url() {
  local url="$1" attempt
  for attempt in {1..24}; do
    if curl --silent --show-error --fail --max-time 12 --output /dev/null "$url" 2>/dev/null; then
      echo "PASS $url"
      return 0
    fi
    sleep 3
  done
  echo "FAIL $url" >&2
  return 1
}

restore() {
  local status=$?
  trap - EXIT
  if (( modified && ! completed )); then
    echo "Deployment failed (exit $status); restoring Gauntlex files from $backup" >&2
    install -m 0755 "$backup/server" "$binary.rollback"
    mv -f "$binary.rollback" "$binary"
    install -m 0644 "$backup/execution.mjs" "$worker.rollback"
    mv -f "$worker.rollback" "$worker"
    systemctl restart gauntlex-e2b-worker.service || true
    systemctl restart gauntlex-backend.service || true
    systemctl is-active --quiet gauntlex-e2b-worker.service || true
    systemctl is-active --quiet gauntlex-backend.service || true
  fi
  exit "$status"
}
trap restore EXIT
trap 'exit 130' INT
trap 'exit 129' HUP
trap 'exit 143' TERM

[[ "$(id -u)" == 0 && "$(uname -m)" == aarch64 ]] || { echo "Requires root on the Gauntlex ARM64 VM" >&2; exit 2; }
for command in git curl tar sha256sum systemctl node npm install; do command -v "$command" >/dev/null; done
[[ -f /etc/gauntlex-backend.env && -f /etc/gauntlex-e2b-worker.env ]]
[[ "$(systemctl show -P WorkingDirectory gauntlex-backend.service)" == "$root" ]]
[[ "$(systemctl show -P WorkingDirectory gauntlex-e2b-worker.service)" == "$root/e2b-worker" ]]
systemctl cat gauntlex-backend.service | grep -Fxq "ExecStart=$binary"
systemctl cat gauntlex-e2b-worker.service | grep -Fxq 'ExecStart=/usr/bin/npm start'
systemctl is-active --quiet gauntlex-backend.service
systemctl is-active --quiet gauntlex-e2b-worker.service
[[ -f "$root/deployed-revision" && "$(cat "$root/deployed-revision")" == "$expected_prior" ]] || {
  echo "Current Gauntlex revision differs from expected rollback target; no files changed" >&2
  exit 2
}
old_binary_sha="$(sha256sum "$binary" | cut -d' ' -f1)"
[[ -f "$worker" && -d "$root/e2b-worker/node_modules" ]]
[[ ! -e "$release" ]]
echo "Rollback binary SHA256: $old_binary_sha"
echo "Rollback source revision: $expected_prior"
echo "Target source revision: $revision"

# All network and compilation work occurs before changing either live file.
mkdir -p "$release"
git clone --quiet --no-checkout https://github.com/Michealshodipo56/Gauntlex.git "$release/src"
git -C "$release/src" fetch --quiet origin "$revision"
git -C "$release/src" checkout --quiet --detach "$revision"
[[ "$(git -C "$release/src" rev-parse HEAD)" == "$revision" ]]
node --check "$release/src/e2b-worker/src/execution.mjs"

toolchain="$root/releases/go1.26.12-linux-arm64"
if [[ ! -x "$toolchain/bin/go" ]]; then
  archive="$release/go1.26.12.linux-arm64.tar.gz"
  curl --fail --location --silent --show-error --retry 3 \
    https://go.dev/dl/go1.26.12.linux-arm64.tar.gz --output "$archive"
  echo "f9d17b1a3568a74cf5ff519f43de64dd6b90460fb0fc875324b3df8aba991428  $archive" | sha256sum --check --status
  mkdir -p "$release/go-extract"
  tar -xzf "$archive" -C "$release/go-extract"
  mv "$release/go-extract/go" "$toolchain"
  rm -f "$archive"
fi
(
  cd "$release/src/backend"
  GOTOOLCHAIN=local "$toolchain/bin/go" mod download
  CGO_ENABLED=0 GOTOOLCHAIN=local "$toolchain/bin/go" build -trimpath -o "$release/server" ./cmd/server
)
test -s "$release/server"
mkdir -p "$backup"
cp -p "$binary" "$backup/server"
cp -p "$worker" "$backup/execution.mjs"
sha256sum "$backup/server" "$backup/execution.mjs" > "$backup/SHA256SUMS"
printf 'prior_binary_sha256=%s\nprior_commit=%s\ntarget_commit=%s\n' "$old_binary_sha" "$expected_prior" "$revision" > "$backup/revision.txt"
echo "Rollback files: $backup"

modified=1
install -m 0644 "$release/src/e2b-worker/src/execution.mjs" "$worker.next"
mv -f "$worker.next" "$worker"
systemctl restart gauntlex-e2b-worker.service
check_url http://127.0.0.1:8090/health

install -m 0755 "$release/server" "$binary.next"
mv -f "$binary.next" "$binary"
systemctl restart gauntlex-backend.service
check_url http://127.0.0.1:8080/health
check_url "$api_url/health"
systemctl is-active --quiet gauntlex-backend.service
systemctl is-active --quiet gauntlex-e2b-worker.service
printf '%s\n' "$revision" > "$root/deployed-revision"
completed=1
echo "DEPLOYED_BACKEND_REVISION=$revision"
echo "ROLLBACK_DIR=$backup"
echo "Process liveness verified; deployment did not request a provider readiness probe."
