# Python curriculum integration

The Python course uses the **409 authored challenges across 23 sections** in
the pinned `python-curriculum/gauntlex/` packages. It replaces the older catalog
built from the historical 693-source-activity inventory. That inventory remains
in the curriculum repository for provenance; it is no longer platform content.

## Content and navigation

`scripts/generate-python-course.mjs` reads each challenge's README, metadata,
starter entrypoint, prerequisites, and supplied tests. It validates complete
numbering from 001 to 409 and prerequisite order, then generates:

- `frontend/src/generated/pythonCurriculum.ts`: titles, objectives, 23 sections,
  task types, filenames, local content paths, and links pinned to the curriculum revision.
- `backend/internal/courses/python_catalog.go`: accepted slugs and global order.
- `backend/internal/courses/python_challenges.json`: server-only acceptance checks
  with their original `starter/` and `tests/` layout.
- `backend/migrations/0011_python_authored_curriculum.sql`: the catalog replacement.

Run `npm run python-curriculum:generate` from `frontend` after preparing the
source revision, or `npm run python-curriculum:check` to detect generated drift.
Already-applied migrations must remain immutable; later curriculum releases need
a new migration rather than rewriting migration 0011 on a deployed database.

The path follows numeric challenge order. Core projects 311–314 precede section
19, while final projects 405–409 return to section 18. Section membership and
global progression are distinct: all nine capstones appear in the section, and
next/previous navigation follows each challenge's global order.

The browser loads only the authored READMEs and incomplete starters. Task tabs
display the actual description, input/output examples, requirements, constraints,
deliverables, and tips. Function challenges edit `solution.py`; programs and
projects edit `main.py`. Missing content produces an error rather than a generic
replacement assignment. Old task bookmarks offer a route to the updated curriculum.

## Running and checking work

Python workspaces accept standard input and quoted command arguments. Terminal
commands select a submitted Python file; they are not arbitrary shell commands.
Use **Run challenge checks** or `python -m pytest tests -q` to check an assignment.

`POST /api/courses/python/units/{unitSlug}/check` verifies the active course and
unlocked task, adds the server-owned test package, and sends it to the isolated
execution worker. Learners cannot provide test files or pytest configuration.
Responses contain a safe result summary, without hidden assertion source.

A successful ordinary run does not complete a Python challenge. The backend
records a passing check before permitting completion, then awards XP once and
unlocks the next challenge. Editing code invalidates the workspace's completion
button; stale responses from an older edit or task cannot enable it again.

The Python Docker image and E2B runtime template include pytest. Rebuild the
Python image or E2B template as part of this rollout; a running old template is
not updated by redeploying the worker service alone. E2B's generic `base` template
is not a verified replacement for the configured Gauntlex runtime.

## Existing learners

Migration 0011 archives legacy Python progress in `archived_course_progress`
before removing the old Python catalog. Its foreign-key cascade removes only
progress referencing those obsolete Python units. The new catalog has distinct
slugs and starts enrolled learners at `python-001-hello`; there is no speculative
transfer of completions between unrelated assignments.

Old XP events remain in account history, while current course XP totals include
only units still present in that course's catalog. Other courses, enrollments,
and their progress are retained. The migration and archive run in the backend's
existing migration transaction at startup.

## Verification

Run both curriculum generation checks, frontend tests, lint, and the production
build. Run `go test ./...` in `backend` and `npm test` in `e2b-worker`.

Database tests use `TEST_DATABASE_URL` and create isolated schemas. They cover
archiving legacy Python progress, leaving TypeScript intact, refusing unchecked
or locked completions, and unlocking the next assignment after passing checks.
Backend CI already provides an ephemeral PostgreSQL service for these tests.

The supplied challenge checks are used as authored. This integration does not
expand their coverage or modify exercises in the curriculum repository; the
curriculum audit's known coverage limitations still apply.
