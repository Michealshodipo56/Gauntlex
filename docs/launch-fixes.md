# Launch fixes and rollout

PR #1 contains the existing Guide retrieval work and these follow-up fixes.

## Submission recovery

The API continues the worker run and result write after an HTTP disconnect. A repeat submission while an attempt is submitted, testing or awaiting audit returns that same attempt with HTTP 202. The browser polls progress for an in-flight attempt and offers the audit only when the server records an audit session ID. If the API process dies, the next submission can release a submitted/testing attempt after its 90-second lease expires, then start a new attempt. The formal worker has a 45-second deadline. An awaiting-audit attempt without a session can explicitly retry session preparation; it never implies that audit questions are ready.

## TypeScript rollout scope

Completion always sends the current editor source to the API. The first unit (`typescript-b1-1`) has a reviewed server-owned contract: explicit string annotation, TypeScript typecheck and a runtime name assertion in the isolated worker. A successful Run by itself never updates progression. Other TypeScript units return HTTP 422 until their own trusted checks are authored; they cannot be marked complete. **Do not announce the full TypeScript course as launch-ready on the strength of the first-unit check.**

The Gauntlex worker needs the matching TypeScript test-mode command (`tsc` then `tsx`) before the API can verify that unit. Keep it isolated from other services.

## Release ordering

1. Inventory the existing Oracle Gauntlex API and worker services, deployment commands and active revisions without printing their environment files or changing the database. Record both rollback targets.
2. Deploy the compatible worker, then the backend from the reviewed merge commit using the existing service configuration. Verify the worker and API `/health` endpoints for deployment liveness. The authenticated `/ready` diagnostic is read-only and remains unverified until a legitimate execution; never allocate an E2B sandbox solely to make a deployment check pass.
3. Only then allow the matching Vercel production frontend to be promoted or auto-deployed. If merging triggers Vercel automatically, temporarily prevent that deployment or stage the backend from the reviewed commit before merging. Restore the previous frontend if it is promoted prematurely.
4. Use a disposable learner for email signup, standalone and in-task Guide, Core/Python/Shell submission through audit-question creation (leave answers untouched), interruption recovery and the first TypeScript unit's failed and passing checks. Record the observed revisions and endpoint results.
