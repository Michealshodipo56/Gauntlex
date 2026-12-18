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

- `/health` is a lightweight process liveness check.
- `/ready` creates a small disposable sandbox and only reports ready after E2B
  successfully executes it. Configure Render to monitor `/ready`.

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
  returns `201 {"id":"..."}`. `dirs` may be omitted.
- `GET /{id}?cursor=0`: returns base64 output, next byte cursor, and
  `closed`; `reset:true` indicates the cursor missed some retained output.
  Pass `&waitMs=900` to wait for output or closure at the current cursor instead
  of getting an immediate empty reply. The maximum is 1200 ms, with at most two
  waiting reads per session. Responses for nonzero waits include `longPoll:true`.
- `PUT /{id}`: same snapshot and dimensions as start, plus a single-line
  `command` (at most 2048 bytes). Stages a fresh working directory in the
  existing VM, prepares the new PTY and submits the command before retiring the old one. A
  failed restart leaves the existing PTY open. The session ID and
  output cursor are unchanged; the browser may clear its display independently.
- `POST /{id}`: send base64 `data`, a `cols`/`rows` pair, or both.
- `DELETE /{id}`: terminate the sandbox and return `204`.

The initial snapshot becomes the PTY working directory. Terminal filesystem
changes do not write back into the editor. Run stages a fresh snapshot so updated
editor files and removed files are reflected without recreating the VM. Up to 30
runs can use one terminal. Each session is limited
to five minutes maximum and closes after 90 seconds without submitted input or
a resize. Shell exit, explicit close, and the output limit also release it.
Sessions do not survive a worker restart. A learner can open two independent terminals at a
time, and the worker allows at most four concurrent playground terminals.
The existing curriculum check and one-shot execution routes are separate.

Deploy the updated worker and API together before the browser frontend. Verify
with a signed-in Playground session: write a Python script with an `input()`
prompt, run it, type a line after the prompt appears, and confirm it returns to
the same shell. This requires a real configured E2B account.
