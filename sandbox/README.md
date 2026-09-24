# Sandbox images

These are the isolated execution environments the backend's
`internal/sandbox.DockerRunner` runs each submission's test suite in
(`Gauntlex.md`'s "Docker-based sandbox for running each subject's own test
suite in isolation"). They're standalone Dockerfiles, not part of the Go
module or the frontend build — build them once per host with:

```bash
./images/build-all.sh
```

## Convention

Each image:

- Runs as a non-root user (`runner`).
- Has no network access at run time (`docker run --network none`) — tests
  must not depend on hitting the internet.
- Expects the submission mounted read-only at `/workspace/submission`,
  containing **both** the student's solution files and the subject's
  official test files merged together (the platform owns the test files;
  the student never sees or supplies them — see `Gauntlex.md`'s "server-side
  test validation" step). Assembling that merged submission is the job of
  the service that calls `sandbox.Runner`, not the image itself.
- Is invoked with a fixed test command per language (`go test ./...`,
  `npm test --silent`, `cargo test`, `./run_tests.sh`) — see
  `backend/internal/sandbox/languages.go`. Exit code 0 means the suite
  passed; anything else is a failure, and stdout/stderr are surfaced back to
  the Guide's next hint per the core loop's escalation rule.

## Adding a language

The runner currently includes C, C++, CSS, Dart, Go, HTML, Java, JavaScript,
Lua, Perl, PHP, Python, Ruby, Rust, Shell, Solidity, SQL, and TypeScript. See
`01-CURRICULUM-MAP.md` §8.7 for the open question about formal test coverage.
Add another language by:

1. Adding a subdirectory here with a `Dockerfile` following the convention
   above.
2. Registering it in `backend/internal/sandbox/languages.go`'s
   `languageImages` map.
3. Adding it to `build-all.sh`.

## Production execution worker

Render does not provide a Docker daemon to the application service. Run the
execution worker on a **dedicated Docker-capable Linux host** (do not place
unrelated workloads on this host). Point a DNS record such as
`runner.gauntlex.com` at the host, then run:

```bash
git clone https://github.com/Michealshodipo56/Gauntlex.git
cd Gauntlex
./sandbox/images/build-all.sh
sudo mkdir -p /var/lib/gauntlex/submissions
sudo chmod 700 /var/lib/gauntlex/submissions
export WORKER_DOMAIN=runner.gauntlex.com
export EXECUTION_SERVICE_TOKEN="$(openssl rand -hex 32)"
docker compose -f sandbox/docker-compose.worker.yml up -d --build
```

Caddy obtains and renews HTTPS automatically. Keep the generated token in a
password manager. Add the same value to Render as `EXECUTION_SERVICE_TOKEN`
and set `EXECUTION_SERVICE_URL=https://runner.gauntlex.com`. The worker only
accepts authenticated requests, caps request/output sizes and concurrency,
and executes submissions in network-disabled containers with CPU, memory,
process, and time limits.

Verify deployment without exposing the token:

```bash
curl https://runner.gauntlex.com/health
```

The expected response is `{"status":"ok"}`. Rotate the token by changing it
on both the worker and Render, then restarting both services.
