import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { startWorker } from "../src/server.mjs";

test("startup, liveness and readiness never allocate an execution or terminal", async t => {
  const token = "test-only-worker-secret-with-32-characters";
  let executions = 0;
  let terminals = 0;
  let unavailable = false;
  let terminalUnavailable = false;
  const server = startWorker(
    { PORT: "0", EXECUTION_SERVICE_TOKEN: token, E2B_API_KEY: "mock-only" },
    {
      executorFactory: () => async () => {
        executions++;
        if (unavailable) throw new Error("synthetic E2B quota reached");
        return { stdout: "mock execution result", exitCode: 0, timedOut: false };
      },
      terminalFactory: () => ({
        operate: async input => {
          terminals++;
          assert.equal(input.action, "open");
          if (terminalUnavailable) throw new Error("synthetic terminal unavailable");
          return { id: "mock-terminal" };
        },
      }),
    },
  );
  t.after(() => new Promise(resolve => server.close(resolve)));
  if (!server.listening) await once(server, "listening");
  const url = `http://127.0.0.1:${server.address().port}`;
  const authenticated = { Authorization: `Bearer ${token}` };
  const jsonHeaders = { ...authenticated, "Content-Type": "application/json" };

  assert.equal(executions, 0);
  assert.equal(terminals, 0);
  for (let i = 0; i < 3; i++) {
    const live = await fetch(url + "/health");
    assert.equal(live.status, 200);
    assert.deepEqual(await live.json(), { status: "ok" });
    assert.equal((await fetch(url + "/health", { method: "HEAD" })).status, 200);
    assert.equal((await fetch(url + "/ready")).status, 401);
    assert.equal((await fetch(url + "/ready", { method: "HEAD" })).status, 401);
    const ready = await fetch(url + "/ready", { headers: authenticated });
    assert.equal(ready.status, 503);
    assert.equal((await ready.json()).providerState, "unverified");
    assert.equal((await fetch(url + "/ready", { method: "HEAD", headers: authenticated })).status, 503);
  }
  assert.equal((await fetch(url + "/execute", { method: "POST", body: "{}" })).status, 401);
  assert.equal((await fetch(url + "/playground-terminal", { method: "POST", body: "{}" })).status, 401);
  assert.equal(executions, 0);
  assert.equal(terminals, 0);

  const response = await fetch(url + "/execute", { method: "POST", headers: jsonHeaders, body: "{}" });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).stdout, "mock execution result");
  assert.equal(executions, 1);
  let ready = await fetch(url + "/ready", { headers: authenticated });
  assert.equal(ready.status, 200);
  assert.equal((await ready.json()).providerState, "verified");
  assert.equal(executions, 1);

  unavailable = true;
  const failure = await fetch(url + "/execute", { method: "POST", headers: jsonHeaders, body: "{}" });
  assert.equal(failure.status, 502);
  ready = await fetch(url + "/ready", { headers: authenticated });
  assert.equal(ready.status, 503);
  assert.equal((await ready.json()).providerState, "unavailable");
  assert.equal((await fetch(url + "/ready", { headers: authenticated })).status, 503);
  assert.equal(executions, 2); // no implicit retries/probes

  const terminal = await fetch(url + "/playground-terminal", { method: "POST", headers: jsonHeaders, body: '{"action":"open"}' });
  assert.equal(terminal.status, 200);
  assert.equal((await terminal.json()).id, "mock-terminal");
  ready = await fetch(url + "/ready", { headers: authenticated });
  assert.equal(ready.status, 200);
  assert.equal((await ready.json()).providerState, "verified");
  assert.equal(executions, 2);
  assert.equal(terminals, 1); // only the explicitly authorized user request
  terminalUnavailable = true;
  assert.equal((await fetch(url + "/playground-terminal", { method: "POST", headers: jsonHeaders, body: '{"action":"open"}' })).status, 502);
  ready = await fetch(url + "/ready", { headers: authenticated });
  assert.equal(ready.status, 503);
  assert.equal((await ready.json()).providerState, "unavailable");
  assert.equal(terminals, 2);
  assert.equal(executions, 2);
});
