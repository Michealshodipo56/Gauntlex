# Gauntlex E2B execution worker

This service implements the authenticated `/execute` contract already used by
the Go API's `RemoteRunner`. Every request creates a fresh E2B sandbox, writes
the submitted files, runs a fixed command for the selected language with no
outbound internet access, captures bounded output, and kills the sandbox.

The service must not be called by the browser. Only the Gauntlex API may call
it, using a strong shared `EXECUTION_SERVICE_TOKEN`. Formal submissions include
server-owned hidden test files assembled by the Go API; those files are never
returned to the learner.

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
