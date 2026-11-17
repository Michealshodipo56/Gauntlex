# Curriculum selection and signup

Signup at `/sign-up` collects first name, last name, and username, followed by
email/password or Google/GitHub authentication. Successful registration opens
`/learn`. `/sign-in` opens the login form directly and retains safe internal
return links. Accounts requiring email verification finish onboarding after
they verify and sign in.

Gauntlex Core, TypeScript, Python, and Shell are available independently. Python uses
409 authored challenges across 23 sections; see [the Python integration](python-curriculum.md).
Shell uses 76 authored tasks across 7 modules; see [the Shell integration](shell-curriculum.md).
TypeScript contains 427 units across 22 modules. Each course keeps its own
enrollment and progress. JavaScript, React, Go, Rust, Java, HTML & CSS, and SQL
remain labeled Coming soon. No Gauntlex Core content is split or repurposed.

`frontend/src/lib/learningPaths.ts` defines catalog metadata and availability.
Enabling another curriculum will also require adding its dedicated content and
route, updating the backend release allowlist, and extending the database check.
An Explore courses sidebar link returns to the catalog at any time.

## Persistence

Migration `0007_learning_paths.sql` creates `user_learning_paths` and assigns
existing profiles to Gauntlex Core. New accounts select Gauntlex Core before accessing
the protected learning pages. The backend applies migrations at startup, so
deploy it with this migration alongside the frontend.

- `GET /api/me/learning-paths` returns the selected curriculum and enrolled paths.
- `PUT /api/me/learning-paths` selects an available course and optionally saves signup
  names and username in one transaction. Username conflicts return HTTP 409.

Both operations use the authenticated user ID. The API and database reject
unreleased curricula. Selection is stored separately from the existing Gauntlex
Core progression and preferences. Deleting a profile cascades to this state.

During a frontend/backend rollout, HTTP 404 from the new endpoint uses the
older API's implicit Gauntlex Core enrollment. Existing learners can still open
their dashboard. Pending signups still see the catalog, and their names and
username are saved through the existing profile endpoint before continuing.
Authentication, server, and network errors remain visible rather than being
treated as a missing feature. The dedicated selection endpoint is used as soon
as the backend deployment includes it.

Signup details temporarily survive OAuth in session storage. For email
verification in another tab, a matching email-scoped draft is kept locally for
up to 24 hours. Drafts contain names and username, never passwords or tokens,
and are removed after curriculum selection succeeds.

## Verification

Run `npm test`, `npm run lint`, and `npm run build` in `frontend`, and
`go test ./...` in `backend`. The database integration test for selection,
profile persistence, and username-conflict rollback requires
`TEST_DATABASE_URL`; it skips when that variable is absent. Live OAuth still
requires deployed provider configuration and callback URLs.

The stored curriculum ID remains `full-stack` so existing enrollments and progress continue to work.
