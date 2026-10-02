# Gauntlex

An AI-guided, project-based coding education platform delivering the 01-edu
curriculum one task at a time. See [Gauntlex.md](Gauntlex.md) for the full
product description and [01-CURRICULUM-MAP.md](01-CURRICULUM-MAP.md) for the
curriculum research this platform is built on.

## Repo layout

```
frontend/   Vite + React + TypeScript, Clerk auth, React Router
backend/    Go HTTP API — Postgres (Neon) store, provider-agnostic AI client
            for the Guide/Auditor, Docker-based sandbox test runner
sandbox/    Self-hosted Docker execution worker and per-language images
e2b-worker/ Hosted E2B execution worker used when the API host has no Docker
```

## Local development

### Prerequisites

- Node 20+, Go 1.26+, Docker
- A [Neon](https://neon.tech) Postgres database
- A [Clerk](https://clerk.com) application (frontend publishable key +
  backend secret key)
- An API key for at least one AI provider: Anthropic or OpenAI

### 1. Database

Migrations run automatically when the backend starts. To apply them manually:

```bash
for migration in backend/migrations/*.sql; do psql "$DATABASE_URL" -f "$migration"; done
```

`0004_curriculum_seed.sql` is generated from the checked-in `01/subjects`
tree and seeds the production curriculum and its sequential prerequisites.
Regenerate it after curriculum changes with
`node scripts/generate_curriculum_seed.mjs`.

### 2. Backend

```bash
cd backend
cp .env.example .env   # fill in DATABASE_URL, CLERK_SECRET_KEY, and an AI provider key
go run ./cmd/server
```

Health check: `curl http://localhost:8080/health`

Build the sandbox execution images once (needed before any submission can
actually be graded — see `sandbox/README.md`):

```bash
./sandbox/images/build-all.sh
```

### 3. Frontend

```bash
cd frontend
cp .env.example .env.local   # fill in VITE_CLERK_PUBLISHABLE_KEY
npm install
npm run dev
```

Opens on `http://localhost:5173`. Sign in via Clerk, then `/dashboard` calls
the backend's `/api/me/current-subject` (Clerk JWT verified server-side).

## Deployment

- Frontend → Vercel, config in `frontend/vercel.json`, target
  `gauntlex.vercel.app` per `Gauntlex.md`.
- Backend → Render, config in `render.yaml` (Docker runtime, builds the root
  `Dockerfile`). In the service settings, Dockerfile Path should be `./Dockerfile`
  and Docker Context `.`. Set the same env vars from `backend/.env.example` in
  Render's dashboard — `sync: false` vars in `render.yaml` are secrets not
  committed anywhere.

## CI

`.github/workflows/frontend-ci.yml` and `backend-ci.yml` build/lint/test each
half of the app independently, path-scoped so a backend-only change doesn't
trigger a frontend build and vice versa.

## Production services

The frontend uses Clerk sessions and the authenticated Go API. Profiles,
preferences, notes, notifications, progress, XP, shares, execution history,
and curriculum state are persisted in Postgres. AI Guide and Auditor calls
use the configured provider.

Local execution uses the Docker sandbox images in `sandbox/images`. Hosted
platforms without a Docker daemon can deploy `e2b-worker/`, then configure the
API's `EXECUTION_SERVICE_URL` and `EXECUTION_SERVICE_TOKEN`. Set `E2B_API_KEY`
only on that worker. Formal curriculum submission sends its server-owned test
bundle directly from the API to the worker; the browser never receives or
supplies hidden tests.

The repository includes both the authenticated self-hosted worker in `sandbox/`
and the managed E2B worker in `e2b-worker/`. See their README files for setup.
A production backend intentionally refuses to start when the worker URL or a
strong token is missing, preventing a deployment whose Run button can never
work.
