# Shell curriculum integration

The Shell course is the **76 authored tasks (SH-001 to SH-076) across 7 modules**
in the pinned `shell-curriculum/` submodule. It is a separate course, selectable
from Explore courses. It is not the optional "Shell challenges" special tasks
that ship with Gauntlex Core, and it shares no tasks or progress with them.

## Source of truth and ordering

`shell-curriculum/README.md` is the ordering document: exercises are imported in
SH-number order and grouped into the seven module directories it lists. The
generator fails if the exercises or module ranges do not match it.

| Module | Directory | Tasks |
| --- | --- | --- |
| 1 | `terminal-foundations` | SH-001 – SH-010 |
| 2 | `streams-and-text` | SH-011 – SH-022 |
| 3 | `bash-basics` | SH-023 – SH-031 |
| 4 | `conditions-and-loops` | SH-032 – SH-041 |
| 5 | `functions-and-data` | SH-042 – SH-049 |
| 6 | `robust-files-and-processes` | SH-050 – SH-058 |
| 7 | `automation-and-advanced-shell` | SH-059 – SH-076 |

The authored descriptions, requirements, tips and examples are shown unchanged.
The curriculum repository contains instructions only, so Gauntlex adds a
platform layer in `shell-course/`:

- `shell-course/tasks/*.tasks`: for each task, a **workspace contract** (which
  file the learner writes and how the checker runs it), the starter files, the
  server-owned **check**, and a reference solution used only by tests. A task that
  cannot be evaluated safely carries a `--- gate` section instead of a check.
- `shell-course/harness/lib.sh`: the check harness (`gx_run`, `expect_*`).

`node scripts/generate-shell-course.mjs` (`npm run shell-curriculum:generate` in
`frontend`) reads both and writes:

- `frontend/src/generated/shellCurriculum.ts` and `shellCurriculumContent.ts`
  (titles, objectives, briefs, contracts, starters; **no checks**),
- `backend/internal/courses/shell_catalog.go`, `shell_challenges.json`,
  `shell_harness.sh` (server-only checks), and `testdata/shell_cases.json`.

`npm run shell-curriculum:check` detects generated drift and runs in CI, which
checks out submodules. Migration `0013_shell_course.sql` allows the `shell`
course in enrollment tables, adds `course_units.gated`/`gate_reason`, and extends
the submission identity constraint. At startup the backend syncs the catalog;
existing learners' progress in every course is untouched.

## Selecting the course and progress

Choosing Shell on Explore courses calls `PUT /api/me/learning-paths`. The
dashboard, curriculum map, task navigation, search and progress page read the
active course. Progress is stored per course (`user_course_progress`,
course-scoped XP and counters), so switching between Gauntlex Core, Python,
Shell and TypeScript never changes another course's progress.

Task order is enforced by the **backend**: only the current unit is unlocked, and
`/api/submissions`, the terminal and the check endpoint answer `403` for locked
units (`409` for gated ones). The browser's lock screens only mirror this.

## The task workspace

The Shell page (`/courses/shell/tasks/:slug`) is built for the actual tasks:

- A file tree and Monaco editor. Learners can create, edit, rename and delete
  files and folders (including nested paths and names with spaces) and toggle the
  executable bit. Starter files, folders and modes come from the authored task.
- A terminal. Commands are sent to `POST /api/courses/shell/units/{slug}/terminal`
  and run in an isolated E2B sandbox. The page prints the real **stdout, stderr
  and exit status**. `check` (or **Run challenge checks**), `clear` and `help` are
  handled by the page; everything else goes to the sandbox.
- Files and the working directory persist between commands (the workspace is
  round-tripped through the browser and rebuilt in a fresh sandbox for every
  command). Shell variables and background processes do not persist; stdin is
  empty, so commands that wait for input see end-of-file.
- Limits: 12 s per command, 4 000-character commands, at most 100 files and
  folders, 100 KB per file and 400 KB per workspace. A file a command grows beyond
  100 KB is dropped and reported, never silently recreated empty.
- The terminal is **not simulated**: nothing is faked in the browser, and the
  worker never runs learner commands in the API process.

### Command policy and isolation

`backend/internal/courses/shell_policy.go` rejects, with a clear message,
commands that make no sense in the course (privilege escalation, package managers,
remote access, container and system administration, debuggers; `curl` only to
loopback). This is a convenience, not the security boundary: it cannot see
through `bash -c "…"`. The boundary is the sandbox: a disposable microVM with no
outbound network, learner code running as an unprivileged user with
`--no-new-privs`, process and time limits, and bounded output. A command that
destroys the sandbox (for example `rm -rf /`) only loses that throwaway VM; the
learner's workspace is unchanged and they see an explanation.

## Formal evaluation

**Run challenge checks** and **Submit for Evaluation** send only the task's
deliverable files and their modes. The server:

1. verifies the unit is the learner's current, unlocked, ungated task;
2. copies **only the deliverables** into a fresh sandbox with the server-owned
   harness and check (learner-supplied fixtures and extra files are ignored);
3. decides the result itself. A pass requires explicit `PASS` lines, no `FAIL`
   line, a matching "N of N checks passed" summary, exit status 0 and no timeout.
   **A bare successful exit never counts**, and a script that prints `PASS` itself
   cannot forge the summary because the harness runs outside learner control;
4. on success creates the audit. The audit is graded by the server against the
   submission; completing it awards XP once (150) and unlocks the next task.

`POST /api/courses/shell/units/{slug}/complete` and any client-supplied result
are rejected. The browser decides no result, completion, XP or unlock.

## Gated tasks

A task that cannot be evaluated safely with the current infrastructure is marked
with a `--- gate` section in its `.tasks` file. Gated tasks stay visible, are
excluded from totals and the unlock chain, and are refused by the submit, check
and terminal endpoints; completion is never granted from a successful command
exit. **Currently no task is gated**: all 76 have a server-owned check, a
reference solution that passes it and a starter that fails it, verified in the
real sandbox.

## Verification

```sh
# frontend/
npm run shell-curriculum:check && npm test && npm run lint && npm run build
# backend/ (TEST_DATABASE_URL enables the database-backed flow tests;
# GX_SHELL_FULL=1 runs every task's reference/starter through the real harness)
go build ./... && go vet ./... && go test ./...
# e2b-worker/
npm test
# every task through the real worker and E2B (needs E2B_API_KEY)
node scripts/live-shell-sweep.mjs
```

## Deployment notes

- The worker (`e2b-worker/src/shellcourse.mjs`) must be deployed with the backend:
  the new `shellcourse` language is rejected by older workers. No E2B template
  rebuild is required (bash, coreutils, `setpriv`, `sudo` and Python are present).
- The Docker and local runners return `ErrShellCourseUnsupported`; the course
  needs the E2B worker (`EXECUTION_SERVICE_URL`/`EXECUTION_SERVICE_TOKEN`).
- Frontend hosting must not need the submodule at build time (content is
  generated), but CI clones submodules to run the drift check.
