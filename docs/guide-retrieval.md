# AI Guide: retrieval and learner progress

The authenticated `POST /api/guide` looks up three kinds of context before calling the configured model:

1. **Platform documentation.** The API embeds the curated learner-facing articles in [knowledge.json](../backend/internal/guide/knowledge.json). It ranks up to three articles by question terms and matched aliases, including common paraphrases. The answer can point to the article's Gauntlex page. If nothing matches, the Guide is told not to invent a platform fact.
2. **Opened task.** The server resolves the task and checks the signed-in learner can access it. Core, Python and Shell use public curriculum briefs; TypeScript reads the authorized unit title and the question's editor context. The general Guide page uses `mode=platform` and does not require a task. The Playground never pulls private course progress or a task brief.
3. **Recorded learner progress.** A read-only PostgreSQL query uses the authenticated user ID and returns the active path plus bounded current/recent/relevant task names, statuses and attempts for Core, Python, Shell and TypeScript. Explicitly named completed tasks outrank other recent completed tasks. Records are a subset, not proof that an unlisted task was never completed. No other learner records, profiles, notes, stored code, hidden test results or audit questions are retrieved. A slow progress lookup does not block general guidance.

This uses sparse retrieval rather than an embedding API or vector database. It adds no migration, API key or new service. Retrieval is deliberately over product facts, not the entire repository, so private operational notes and answer keys never enter the index. Update the document and regression tests when the UI or learning rules change.

## Rollout and smoke test

Deploy the Go API before the frontend so the new general Guide request mode and TypeScript context are recognized. Keep the existing provider configuration. Sign in with a test learner, ask the general Guide how tasks unlock and which task is current, switch to Python or Shell and verify the active-course answer, and open a task to confirm a hint references the actual brief without returning a solution. Try again after completing a task; the next request should see the recorded change. The Auditor and its answer flow are unchanged.
