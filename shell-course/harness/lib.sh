# Gauntlex Shell course check harness.
#
# Server-owned: this file and every check are embedded in the backend binary and
# written to the isolated sandbox at evaluation time. They are never shipped to
# the browser. A check sources this library, builds fresh fixtures, runs the
# learner's deliverables, and prints `PASS <label>` / `FAIL <label>` lines. The
# process exits 0 only when every check passed.
#
# Layout provided by the sandbox worker:
#   $GX_ROOT/learner/...   the learner's deliverable files (modes preserved)
#   $GX_ROOT/tests/...     this harness and the task's check (root-only when the
#                          sandbox allows it, so learner code cannot read it)

export LC_ALL=C
GX_ROOT=${GX_ROOT:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}
GX_LEARNER=${GX_LEARNER:-$GX_ROOT/learner}
GX_PASS=0
GX_FAIL=0
GX_CASES=()
GX_TMP=$(mktemp -d /tmp/gx-run.XXXXXX)
chmod 755 "$GX_TMP"

GX_UID=$(stat -c %u "$GX_LEARNER" 2>/dev/null || id -u)
GX_GID=$(stat -c %g "$GX_LEARNER" 2>/dev/null || id -g)
GX_AS=()
GX_IS_ROOT=0
if [ "$(id -u)" = 0 ] && [ "$GX_UID" != 0 ]; then
  GX_IS_ROOT=1
  # Learner code never keeps supplementary groups (the sandbox user is in sudo)
  # and can never regain privileges through a setuid binary.
  GX_AS=(setpriv --reuid="$GX_UID" --regid="$GX_GID" --clear-groups --no-new-privs)
fi
GX_USER=$(id -un "$GX_UID" 2>/dev/null || echo learner)
GX_SETSID=$(command -v setsid || true)

gx_stop_watch() {
  if [ -n "${GX_WATCH:-}" ]; then
    pkill -KILL -P "$GX_WATCH" 2>/dev/null
    kill -KILL "$GX_WATCH" 2>/dev/null
    GX_WATCH=""
  fi
}
gx_cleanup() {
  [ -n "${BGPID:-}" ] && kill -KILL "$BGPID" 2>/dev/null
  gx_stop_watch
  cd /tmp
  rm -rf "$GX_TMP" "${GX_CASES[@]}"
}
trap gx_cleanup EXIT

# ---------------------------------------------------------------- reporting
ok() { GX_PASS=$((GX_PASS + 1)); printf 'PASS %s\n' "$1"; }
bad() {
  GX_FAIL=$((GX_FAIL + 1))
  printf 'FAIL %s\n' "$1"
  [ -n "${2:-}" ] && printf '     hint: %s\n' "$2"
  return 1
}
gx_got() {
  local text=$1
  [ -z "$text" ] && { printf '     got: (nothing)\n'; return; }
  text=$(printf '%s' "$text" | head -c 200 | tr '\n' '|')
  printf '     got: %s\n' "$text"
}
gx_finish() {
  printf -- '--\n%d of %d checks passed\n' "$GX_PASS" "$((GX_PASS + GX_FAIL))"
  [ "$GX_FAIL" = 0 ] && [ "$GX_PASS" -gt 0 ]
}

# ---------------------------------------------------------------- workspace
case_new() {
  CASE=$(mktemp -d /tmp/gx-case.XXXXXX)
  GX_CASES+=("$CASE")
  chmod 755 "$CASE"
  local name
  for name in $GX_DELIVERABLES; do
    mkdir -p "$CASE/$(dirname "$name")"
    cp -p "$GX_LEARNER/$name" "$CASE/$name"
  done
  cd "$CASE" || exit 1
}
gx_own() { [ "$GX_IS_ROOT" = 1 ] && chown -R "$GX_UID:$GX_GID" "${1:-$CASE}" 2>/dev/null; return 0; }

# ---------------------------------------------------------------- execution
gx_env_args() {
  GX_ENVV=("PATH=/usr/local/bin:/usr/bin:/bin" "HOME=${GX_HOME:-$CASE}" "USER=$GX_USER" "LOGNAME=$GX_USER" "LANG=C" "LC_ALL=C" "TERM=dumb")
  local pair key skip
  for pair in "${GX_SETENV[@]}"; do
    key=${pair%%=*}
    local keep=() item
    for item in "${GX_ENVV[@]}"; do [ "${item%%=*}" = "$key" ] || keep+=("$item"); done
    GX_ENVV=("${keep[@]}" "$pair")
  done
  for key in "${GX_UNSETENV[@]}"; do
    local keep=() item
    for item in "${GX_ENVV[@]}"; do [ "${item%%=*}" = "$key" ] || keep+=("$item"); done
    GX_ENVV=("${keep[@]}")
  done
}

# gx_run [-d DIR] [-i INPUT] [-t SECS] [-e K=V]... [-u KEY]... -- command args...
# Runs one learner command with a minimal environment, a time limit and
# captured streams. Sets CODE, OUT and ERR (trailing newlines trimmed) and
# keeps the raw streams in $GX_TMP/stdout and $GX_TMP/stderr.
gx_run() {
  local dir=${CASE:-/tmp} input="" secs=5
  GX_SETENV=()
  GX_UNSETENV=()
  while [ $# -gt 0 ]; do
    case $1 in
      -d) dir=$2; shift 2 ;;
      -i) input=$2; shift 2 ;;
      -t) secs=$2; shift 2 ;;
      -e) GX_SETENV+=("$2"); shift 2 ;;
      -u) GX_UNSETENV+=("$2"); shift 2 ;;
      --) shift; break ;;
      *) break ;;
    esac
  done
  gx_env_args
  gx_own
  : >"$GX_TMP/stdout"
  : >"$GX_TMP/stderr"
  (
    cd "$dir" || exit 97
    ulimit -f 4096 2>/dev/null
    printf '%s' "$input" | "${GX_AS[@]}" env -i "${GX_ENVV[@]}" timeout -k 1 "$secs" "$@" >"$GX_TMP/stdout" 2>"$GX_TMP/stderr"
  )
  CODE=$?
  OUT=$(head -c 65536 "$GX_TMP/stdout")
  ERR=$(head -c 65536 "$GX_TMP/stderr")
}
# Convenience: run a learner script with bash from the case directory.
gx_bash() { local script=$1; shift; gx_run "${GX_OPTS[@]}" -- bash "$CASE/$script" "$@"; }

# Background processes (signals, long-running scripts).
# gx_bg [-d DIR] [-e K=V]... -- command args...   sets BGPID
gx_bg() {
  local dir=$CASE
  GX_SETENV=()
  GX_UNSETENV=()
  while [ $# -gt 0 ]; do
    case $1 in
      -d) dir=$2; shift 2 ;;
      -e) GX_SETENV+=("$2"); shift 2 ;;
      --) shift; break ;;
      *) break ;;
    esac
  done
  gx_env_args
  gx_own
  : >"$GX_TMP/bg.out"
  : >"$GX_TMP/bg.err"
  (
    cd "$dir" || exit 97
    exec "${GX_AS[@]}" $GX_SETSID env -i --default-signal=INT,QUIT,TERM,HUP "${GX_ENVV[@]}" "$@" </dev/null >"$GX_TMP/bg.out" 2>"$GX_TMP/bg.err"
  ) &
  BGPID=$!
  ( sleep 25; kill -KILL "$BGPID" 2>/dev/null ) >/dev/null 2>&1 </dev/null &
  GX_WATCH=$!
  disown "$GX_WATCH" 2>/dev/null
}
# gx_wait_for SECS command... : poll until the command succeeds.
gx_wait_for() {
  local secs=$1 n=0
  shift
  while [ "$n" -lt $((secs * 20)) ]; do
    "$@" >/dev/null 2>&1 && return 0
    # A finished background process can no longer make the condition true.
    if [ -n "${BGPID:-}" ] && ! gx_alive; then "$@" >/dev/null 2>&1 && return 0; return 1; fi
    sleep 0.05
    n=$((n + 1))
  done
  return 1
}
gx_bg_out_has() { grep -Fq -- "$1" "$GX_TMP/bg.out"; }
gx_signal() { kill -"$1" "$BGPID" 2>/dev/null; }
# Signal the whole process group, like Ctrl+C does for a foreground pipeline.
gx_signal_group() { kill -"$1" -- "-$BGPID" 2>/dev/null || kill -"$1" "$BGPID" 2>/dev/null; }
gx_alive() { kill -0 "$BGPID" 2>/dev/null && [ "$(ps -o stat= -p "$BGPID" 2>/dev/null | cut -c1)" != Z ]; }
# gx_bg_reap SECS : wait for exit (kill if it overstays). Sets BG_CODE BG_OUT BG_ERR BG_ALIVE.
gx_bg_reap() {
  local secs=${1:-3}
  BG_ALIVE=0
  if ! gx_wait_for "$secs" bash -c "! kill -0 $BGPID 2>/dev/null || [ \"\$(ps -o stat= -p $BGPID | cut -c1)\" = Z ]"; then
    BG_ALIVE=1
    kill -KILL "$BGPID" 2>/dev/null
  fi
  wait "$BGPID" 2>/dev/null
  BG_CODE=$?
  kill -KILL -- "-$BGPID" 2>/dev/null
  gx_stop_watch
  BGPID=""
  BG_OUT=$(head -c 65536 "$GX_TMP/bg.out")
  BG_ERR=$(head -c 65536 "$GX_TMP/bg.err")
}

# ---------------------------------------------------------------- assertions
check() { local label=$1; shift; if "$@" >/dev/null 2>&1; then ok "$label"; else bad "$label"; fi; }
expect() { if [ "$2" = "$3" ]; then ok "$1"; else bad "$1" "${4:-}"; gx_got "$2"; fi; }
expect_out() { if [ "$OUT" = "$2" ]; then ok "$1"; else bad "$1" "${3:-}"; gx_got "$OUT"; fi; }
expect_out_words() {
  local got want
  got=$(printf '%s' "$OUT" | tr -s '[:space:]' ' ' | sed 's/^ //; s/ $//')
  want=$(printf '%s' "$2" | tr -s '[:space:]' ' ' | sed 's/^ //; s/ $//')
  if [ "$got" = "$want" ]; then ok "$1"; else bad "$1" "${3:-}"; gx_got "$OUT"; fi
}
expect_out_has() { if printf '%s\n' "$OUT" | grep -Fq -- "$2"; then ok "$1"; else bad "$1" "${3:-}"; gx_got "$OUT"; fi; }
expect_out_re() { if printf '%s\n' "$OUT" | grep -Eq -- "$2"; then ok "$1"; else bad "$1" "${3:-}"; gx_got "$OUT"; fi; }
expect_out_end() { case $OUT in *"$2") ok "$1" ;; *) bad "$1" "${3:-}"; gx_got "$OUT" ;; esac; }
expect_out_lacks() { if printf '%s\n' "$OUT" | grep -Fq -- "$2"; then bad "$1" "${3:-}"; gx_got "$OUT"; else ok "$1"; fi; }
expect_out_empty() { if [ -z "$OUT" ]; then ok "$1"; else bad "$1" "${2:-}"; gx_got "$OUT"; fi; }
expect_err_has() { if printf '%s\n' "$ERR" | grep -Fq -- "$2"; then ok "$1"; else bad "$1" "${3:-}"; gx_got "$ERR"; fi; }
expect_err_re() { if printf '%s\n' "$ERR" | grep -Eq -- "$2"; then ok "$1"; else bad "$1" "${3:-}"; gx_got "$ERR"; fi; }
expect_err_nonempty() { if [ -n "$ERR" ]; then ok "$1"; else bad "$1" "${2:-explain the problem on standard error}"; fi; }
expect_err_empty() { if [ -z "$ERR" ]; then ok "$1"; else bad "$1" "${2:-}"; gx_got "$ERR"; fi; }
expect_code() { if [ "$CODE" = "$2" ]; then ok "$1"; else bad "$1" "${3:-exit status was $CODE}"; fi; }
expect_ok() { if [ "$CODE" = 0 ]; then ok "$1"; else bad "$1" "exit status was $CODE"; gx_got "$ERR"; fi; }
expect_fail() { if [ "$CODE" != 0 ] && [ "$CODE" != 124 ]; then ok "$1"; else bad "$1" "${2:-must exit with a nonzero status}"; fi; }
expect_done() { if [ "$CODE" != 124 ] && [ "$CODE" != 137 ]; then ok "$1"; else bad "$1" "${2:-the script did not finish in time}"; fi; }
expect_file() { if [ -f "$2" ] && [ ! -L "$2" ]; then ok "$1"; else bad "$1" "${3:-}"; fi; }
expect_dir() { if [ -d "$2" ]; then ok "$1"; else bad "$1" "${3:-}"; fi; }
expect_missing() { if [ ! -e "$2" ] && [ ! -L "$2" ]; then ok "$1"; else bad "$1" "${3:-}"; fi; }
expect_content() {
  local got
  got=$(cat "$2" 2>/dev/null)
  if [ -f "$2" ] && [ "$got" = "$3" ]; then ok "$1"; else bad "$1" "${4:-}"; [ -f "$2" ] && gx_got "$got"; fi
}
expect_same() { if cmp -s "$2" "$3"; then ok "$1"; else bad "$1" "${4:-}"; fi; }
expect_mode() {
  local mode
  mode=$(stat -c %a "$2" 2>/dev/null)
  if [ "$mode" = "$3" ]; then ok "$1"; else bad "$1" "${4:-mode is ${mode:-missing}}"; fi
}
# Static look at the learner's source (comments excluded).
gx_src() { grep -v '^[[:space:]]*#' "$CASE/$1" 2>/dev/null; }
expect_src() { if gx_src "$2" | grep -Eq -- "$3"; then ok "$1"; else bad "$1" "${4:-}"; fi; }
expect_no_src() { if gx_src "$2" | grep -Eq -- "$3"; then bad "$1" "${4:-}"; else ok "$1"; fi; }
# The first output line / numbers.
gx_lines() { printf '%s' "$1" | grep -c '' ; }
gx_sorted() { printf '%s\n' "$1" | sort; }
gx_now() { date +%s; }
