<div align="center">
<a href="https://gauntlex.vercel.app/"><img src="assets/banner.jpg" alt="Gauntlex project preview" width="900"></a>

# Gauntlex

**Solve. Build. Prove. Move forward.**

An AI-guided, project-based programming education platform.

[Live application](https://gauntlex.vercel.app/) · [Learning paths](docs/learning-paths.md) · [Product overview](Gauntlex.md)

![React](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Go](https://img.shields.io/badge/Go-00ADD8?style=flat-square&logo=go&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white)

</div>

## At a glance

| Explore | What it does |
| --- | --- |
| **Solve** | Work through sequential programming challenges with AI guidance. |
| **Build** | Test your own solutions and iterate inside the learning workflow. |
| **Prove** | Explain your reasoning during the audit before moving forward. |

## Overview

Gauntlex is designed for learners who want to develop practical programming ability through a sequence of increasingly challenging tasks. Rather than treating a lesson as complete after reading it, the platform combines guided reasoning, code execution, formal evaluation and progress tracking.

| Capability | Purpose |
| --- | --- |
| AI Guide | Helps learners reason through problems without relying on ready-made answers. |
| AI Auditor | Supports evaluation and assessment of submitted work. |
| Execution workers | Run code in isolated Docker or managed E2B environments. |
| Sequential progression | Unlocks eligible tasks after formal evaluation. |
| Learning paths | Organizes the 01-edu, Python and TypeScript curricula. |
| Persistent workspace | Stores progress, notes, preferences and execution history in PostgreSQL. |

## Learning workflow

```mermaid
flowchart LR
  A[Read challenge] --> B[Reason with Guide]
  B --> C[Write and run code]
  C --> D[Submit for evaluation]
  D --> E{Pass?}
  E -->|Yes| F[Next eligible challenge]
  E -->|No| B
```

### Curriculum highlights

- [Python course](docs/python-curriculum.md): 409 challenges, from fundamentals to application development.
- [TypeScript course](docs/typescript-curriculum.md): independent progress and focused tasks.
- [01-edu curriculum mapping](01-CURRICULUM-MAP.md): source curriculum research and integration.

Gauntlex is an independent project that integrates curriculum material from upstream sources; it is not an official 01-edu or Learn2Earn service. Imported content remains subject to its original terms.

> **Project status:** active development. Formal grading requires a configured execution worker and server-owned tests. Not every imported challenge has an available evaluator.

## AI engineering experiments

- [Retrieval and RAG prototype](experiments/retrieval/README.md): a reproducible Python benchmark comparing question-to-document retrieval using a TF-IDF baseline, with an optional pretrained embedding encoder and an optional LLM generation path.
- Initial local baseline: Recall@1 and Recall@3 of 10/12 (83.33%), MRR 0.8333 on eight public architecture summaries and twelve hand-labelled development questions. This is not a production metric; dense retrieval and generation remain unverified.

The experiment is independent of the deployed Guide and Auditor. See its documentation for reproduction commands, error analysis and next steps.

## Repo layout

```
frontend/   Vite + React + TypeScript, Neon Auth, React Router
backend/    Go HTTP API — Postgres (Neon) store, provider-agnostic AI client
            for the Guide/Auditor, Docker-based sandbox test runner
sandbox/    Self-hosted Docker execution worker and per-language images
e2b-worker/ Hosted E2B execution worker used when the API host has no Docker
typescript-curriculum/ Pinned source for the focused TypeScript course
```

## Local development

### Prerequisites

- Node 20+, Go 1.26+, Docker
- A [Neon](https://neon.tech) Postgres database
- [Neon Auth](https://neon.com/docs/neon-auth/overview) enabled on the database branch
- An API key for at least one AI provider: Anthropic or OpenAI

Clone the curriculum submodules before installing or building:

```bash
git submodule update --init --recursive
```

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
cp .env.example .env   # fill in DATABASE_URL, NEON_AUTH_URL, and an AI provider key
go run ./cmd/server
```

Liveness check: `curl http://localhost:8080/health`

Dependency readiness check: `curl http://localhost:8080/ready`. Readiness only
returns 200 when Postgres and the configured execution worker are reachable.

Build the sandbox execution images once (needed before any submission can
actually be graded — see `sandbox/README.md`):

```bash
./sandbox/images/build-all.sh
```

### 3. Frontend

```bash
cd frontend
cp .env.example .env.local   # fill in VITE_NEON_AUTH_URL
npm install
npm run dev
```

Opens on `http://localhost:5173`. Sign in via Neon Auth, then `/dashboard` calls
the backend's `/api/me/current-subject` (Neon JWT verified server-side).

## Deployment

- Frontend → Vercel, config in `frontend/vercel.json`, target
  `gauntlex.vercel.app` per `Gauntlex.md`.
- Backend → Oracle Cloud is the primary production host. Build the root
  `Dockerfile`, expose the API through HTTPS, and configure the variables from
  `backend/.env.example` on the Oracle service. The application runs migrations,
  including focused-course progress, when the backend starts.
- Render → fallback deployment only. `render.yaml` remains available for a
  temporary recovery deployment using the same image and environment contract.

Enable Auth on the same Neon production branch used by `DATABASE_URL`, then:

1. Add `https://gauntlex.vercel.app` and `http://localhost:5173` as trusted
   origins in Neon Auth. A custom domain is not required.
2. Enable email/password plus the Google and GitHub providers you want to use.
3. Copy that branch's Auth URL into Vercel as `VITE_NEON_AUTH_URL` and into
   Oracle Cloud as `NEON_AUTH_URL`. Set Vercel's `VITE_API_BASE_URL` to the
   Oracle backend origin including `https://`, then redeploy both services.
   Configure the same values on Render only when activating the fallback.

OAuth users keep their provider avatar through Neon Auth. Neon creates new
user IDs, so existing Clerk-owned progress is not automatically reassigned;
perform an explicit ID migration before removing Clerk if that historical
progress must be retained.

## CI

`.github/workflows/frontend-ci.yml` and `backend-ci.yml` build/lint/test each
half of the app independently, path-scoped so a backend-only change doesn't
trigger a frontend build and vice versa.

## Production services

The frontend uses Neon Auth sessions and the authenticated Go API. Profiles,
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

At startup the backend reconciles curriculum release status with the trusted
formal-test catalog. Only non-optional subjects with server-owned tests enter
sequential progression; imported subjects without a complete evaluator remain
visible in the curriculum but locked. Adding curriculum content therefore does
not accidentally create tasks that can be completed by merely compiling.

## Production verification

CI runs Go build/vet/tests against PostgreSQL, builds the production backend
and execution images, runs the E2B worker tests, and builds/lints the frontend.
After deployment verify both dependency-aware endpoints using the Oracle Cloud
origins configured for the worker and API:

```bash
curl --fail https://<oracle-execution-worker-origin>/ready
curl --fail https://<oracle-api-origin>/ready
```

The first endpoint proves that the worker can create and execute a disposable
E2B sandbox. The second proves that the API can reach both Postgres and that
worker. Keep `/health` for liveness monitors and use `/ready` for deployment
health checks.

The equivalent Render endpoints are fallback checks and must not be used as the
frontend's primary API origin while Oracle Cloud is healthy.

## Creator

Built by [Micheal Shodipo](https://michealshodipo.dev/) ([@Michealshodipo56](https://github.com/Michealshodipo56)).

## License

Gauntlex's original software and documentation are licensed under the [MIT License](LICENSE). Third-party dependencies, submodules, imported or derived curriculum content, and third-party assets remain subject to their own applicable terms; the MIT license does not grant rights in material owned by others.
