# Gauntlex E2B execution worker

This service implements the authenticated `/execute` contract already used by
the Go API's `RemoteRunner`. Every request creates a fresh E2B sandbox, writes
the submitted files, runs a fixed command for the selected language with no
outbound internet access, captures bounded output, and kills the sandbox.

The service must not be called by the browser. Only the Gauntlex API may call
it, using a strong shared `EXECUTION_SERVICE_TOKEN`. Formal submissions include
server-owned hidden test files assembled by the Go API; those files are never
returned to the learner.

## Shell course mode

The `shellcourse` language serves the Shell course (see `docs/shell-curriculum.md`)
and is implemented in `src/shellcourse.mjs`. `mode: "test"` stages the learner's
deliverables with a server-owned harness in a root-only directory, runs it as root
and drops learner code to an unprivileged user (failing closed if that cannot be
set up); `mode: "session"` rebuilds the learner's workspace in a fresh sandbox,
runs one bounded command and returns its stdout, stderr, exit status and the
resulting workspace. Both need no template changes.

## Build the runtime template

Set `E2B_API_KEY` in your shell, then run:

```bash
npm ci
npm run template:build
```

Set `E2B_TEMPLATE_ID=gauntlex-runtime` on the deployed worker. The template
contains all languages currently exposed by Gauntlex.

## Run locally

Copy `.env.example` to `.env`, set its secrets, then export the variables or
use your preferred environment loader before running `npm start`. Configure the
Go API with:

```text
EXECUTION_SERVICE_URL=http://localhost:8090
EXECUTION_SERVICE_TOKEN=<the same strong token>
```

Do not put `E2B_API_KEY` in the frontend or in version control.

## Health checks

- `GET/HEAD /health` is lightweight process liveness. Configure Render and
  deployment scripts to monitor this endpoint. It does not contact E2B.
- `GET/HEAD /ready` requires the existing service token and observes the last
  legitimate execution. It returns 503 with `providerState: "unverified"`
  after boot until a genuine authenticated run or terminal opens successfully.
  It reports `verified` after that success and `unavailable` after a provider
  failure. It never provisions a sandbox or retries a probe.
- The Go API's remote-worker readiness endpoint also requires service-token
  authorization before contacting the worker. Public visitors and ordinary
  health checks cannot trigger a provider readiness call.

Do not use readiness as an automatic sandbox test or a deployment health gate.
Validate actual execution only when the learner requests a run or an operator
explicitly authorizes a bounded end-to-end execution and its provider usage.
Historical Oracle worker-release scripts that contain real smoke tests or may
restart a pre-fix worker require an explicit `GAUNTLEX_VERIFY_E2B=1` opt-in after
confirming the allowance, and refuse to make changes otherwise. They still
run their reviewed release gates when opted in.

The API and worker must use the exact same `EXECUTION_SERVICE_TOKEN`. Generate
it yourself with a cryptographically secure password generator; it is a shared
service secret, not a credential supplied by E2B.

## Playground browser terminal

The authenticated Go API opens and proxies the interactive PTY. The worker's
internal `POST /playground-terminal` requires the same service token as
`/execute`; the browser never sees that token, the E2B key or any E2B address.
Each terminal is bound to the signed-in learner's identity and gets its own
network-disabled E2B VM. Unlike the Shell course, this is a live Bash process:
commands, input, Ctrl+C and resize reach the same PTY. No template changes are
needed for environments already running the `gauntlex-runtime` template.

Browser API under `/api/playground/terminal`:

- `POST /`: `{files: {"src/main.py": "..."}, dirs: ["src"], cols: 80, rows: 24}`
  returns `201 {"id":"..."}`. `dirs` may be omitted. When a single-line
  `command` is included, the shell starts it before showing its prompt and
  the response also includes `"ran":true`.
- `GET /{id}?cursor=0`: returns base64 output, next byte cursor, and
  `closed`; `reset:true` indicates the cursor missed some retained output.
  Pass `&waitMs=900` to wait for output or closure at the current cursor instead
  of getting an immediate empty reply. The maximum is 1200 ms, with at most two
  waiting reads per session. Responses for nonzero waits include `longPoll:true`.
  Closed sessions may also return a `reason`: `idle`, `expired`, `exit`,
  `output`, or `error`. `running` tracks runs started with `command`; a
  closed session may include `interrupted:true` when a Run was cut short.
  Neither closure reasons nor private lifecycle markers are printed into the
  shell output.
- `PUT /{id}`: same snapshot and dimensions as start, plus a single-line
  `command` (at most 2048 bytes). Stages a fresh working directory in the
  existing VM, starts the command quietly in the new PTY, and retires the old
  PTY only after the replacement confirms readiness. A failed restart leaves
  the existing PTY open. The session ID and
  output cursor are unchanged; the browser may clear its display independently.
- `POST /{id}`: send base64 `data`, a `cols`/`rows` pair, or both.
- `DELETE /{id}`: terminate the sandbox and return `204`.

The initial snapshot becomes the PTY working directory. Terminal filesystem
changes do not write back into the editor. Run stages a fresh snapshot so updated
editor files and removed files are reflected without recreating the VM. Up to 30
runs can use one terminal. Each session is limited
to five minutes maximum. An idle shell closes after 90 seconds without input
or terminal output, but a Run (including a program waiting for input) is protected
from this idle cutoff until it finishes. Passive polling and resizing do not
keep sessions alive. Shell exit, explicit close, and the output limit also release it.
Sessions do not survive a worker restart. A learner can open two independent terminals at a
time, and the worker allows at most four concurrent playground terminals.
The existing curriculum check and one-shot execution routes are separate.

Deploy the updated worker and API together before the browser frontend. Verify
with a signed-in Playground session: write a Python script with an `input()`
prompt, run it, type a line after the prompt appears, and confirm it returns to
the same shell. This requires a real configured E2B account.

### Anonymous Playground terminal

Deploy the updated API and worker together. Anonymous runs use a separate,
authenticated API-to-worker endpoint; an old worker rejects this endpoint
rather than running guests with account quotas. Guest sandboxes use the same
network-disabled E2B runtime and unprivileged user as authenticated terminals.
No sandbox or worker credential is exposed to the browser.

Expect one guest sandbox per worker (and zero if the worker only has one slot),
with a two-minute maximum VM lifetime, a 35-second idle cutoff, at most six
reruns per VM, and 16 guest VM starts per rolling ten minutes. Signed-in
terminal quotas are unchanged. The API also throttles guest grants and VM
opens per source IPv4 address or IPv6 /64. Grant credentials expire after 30
minutes or an API process restart; a browser can obtain another grant when the
user starts a new terminal. No guest workspace is stored in account data.

By default the API ignores forwarding headers, so users behind one reverse
proxy share its source allowance. Only on a loopback-only upstream, an operator
may set `GAUNTLEX_GUEST_TRUST_LOOPBACK_PROXY=1` for the API and configure the
reverse proxy to overwrite `X-Gauntlex-Client-IP` unconditionally with the
actual client address (for example, Caddy's
`header_up X-Gauntlex-Client-IP {remote_host}` in a direct-edge deployment).
Do not enable this if a client header can reach the API unchanged.
