# TypeScript curriculum integration

The focused TypeScript course is sourced from the
[`typescript-curriculum`](https://github.com/Michealshodipo56/typescript-curriculum)
submodule. `curriculum/sequence.json` is the machine-readable equivalent of the
authoritative `CURRICULUM.md` order.

## Updating the course

```bash
git submodule update --init --recursive
git -C typescript-curriculum pull --ff-only origin main
cd frontend
npm run curriculum:generate
npm run curriculum:check
```

Commit the submodule pointer and all three generated artifacts:

- `frontend/src/generated/typescriptCurriculum.ts`
- `backend/internal/courses/typescript_catalog.go`
- `backend/migrations/0008_typescript_curriculum.sql`

The drift check fails when these generated catalogs no longer match the pinned
curriculum source.

## Progress model

Course enrollment and active-course selection are independent concepts.
Selecting another course updates `user_learning_paths.active_path` and keeps
all entries in `user_enrolled_paths`. TypeScript progress is stored separately
in `user_course_progress`, keyed by user, course, and unit. Core progress remains
in the existing formal submission/audit tables.

The active course controls the dashboard, curriculum, progress page, and task
search. Switching a course never deletes or rewrites progress from another
course.

## Content delivery

Local exercises load only authored instruction and editable template files.
Tests, solutions, lockfiles, and unrelated repository files are not bundled
into the browser. Exercises whose source license does not allow redistribution
remain link-only and point to the pinned upstream commit recorded by the
curriculum.

The backend owns ordered unlocking. A client cannot complete a locked unit,
complete a unit from an inactive course, or choose a curriculum that is not in
the server allowlist.
