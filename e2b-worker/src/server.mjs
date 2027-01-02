import { timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { createExecutor, limits } from "./execution.mjs";
import { Sandbox } from "e2b";
import { createPlaygroundTerminal } from "./playground.mjs";

const maxBodyBytes = Math.max(limits.maxRequestBytes + 32_000, 900_000);

function respond(response, status, payload) {
  response.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  response.end(JSON.stringify(payload));
}

function publicExecutionError(error) {
  const message = String(error?.message || "").toLowerCase();
  if (message.includes("template") && (message.includes("not found") || message.includes("does not exist") || message.includes("access"))) {
    return "The E2B runtime template is unavailable. Build gauntlex-runtime in the same E2B team and verify E2B_TEMPLATE_ID.";
  }
  if (message.includes("api key") || message.includes("unauthorized") || message.includes("status 401") || message.includes("status code 401")) {
    return "E2B rejected the worker API key. Replace E2B_API_KEY with an active key from the same E2B team as the runtime template.";
  }
  if (message.includes("quota") || message.includes("credit") || message.includes("rate limit") || message.includes("status 429")) {
    return "The E2B account has reached its execution limit. Check its quota or billing and retry.";
  }
  return "The secure execution service could not complete this run.";
}

async function readJSON(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > maxBodyBytes) throw Object.assign(new Error("request is too large"), { status: 413 });
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw Object.assign(new Error("invalid JSON"), { status: 400 });
  }
}

// Inject the real executor and terminal only at process start. Constructing or
// checking the HTTP service must never allocate an E2B sandbox.
export function createWorkerServer({ token, maxConcurrent = 10, execute, terminal }) {
  if (typeof token !== "string" || token.length < 32) throw new Error("EXECUTION_SERVICE_TOKEN must contain at least 32 characters");
  if (!Number.isInteger(maxConcurrent) || maxConcurrent < 1 || maxConcurrent > 100) throw new Error("MAX_CONCURRENT_EXECUTIONS must be between 1 and 100");

  let active = 0;
  let providerState = "unverified";
  let providerError = "E2B runtime has not been verified by a legitimate execution since this worker started.";
  function markVerified() { providerState = "verified"; providerError = ""; }
  function authorized(header = "") {
    if (!header.startsWith("Bearer ")) return false;
    const supplied = Buffer.from(header.slice(7));
    const expected = Buffer.from(token);
    return supplied.length === expected.length && timingSafeEqual(supplied, expected);
  }

  const server = createServer(async (request, response) => {
    if ((request.method === "GET" || request.method === "HEAD") && request.url === "/health") {
      if (request.method === "HEAD") {
        response.writeHead(200, { "cache-control": "no-store" });
        return response.end();
      }
      return respond(response, 200, { status: "ok" });
    }
    if ((request.method === "GET" || request.method === "HEAD") && request.url === "/ready") {
      // Operator-only observation of the last legitimate execution; no probes.
      if (!authorized(request.headers.authorization)) return respond(response, 401, { error: "unauthorized" });
      const ready = providerState === "verified";
      const code = ready ? 200 : 503;
      if (request.method === "HEAD") {
        response.writeHead(code, { "cache-control": "no-store" });
        return response.end();
      }
      return respond(response, code, { status: ready ? "ready" : "not_ready", provider: "e2b", providerState, ...(!ready ? { error: providerError } : {}) });
    }
    if (request.method === "POST" && (request.url === "/playground-terminal" || request.url === "/playground-guest-terminal")) {
      if (!authorized(request.headers.authorization)) return respond(response, 401, { error: "unauthorized" });
      let input;
      try {
        input = await readJSON(request);
        const result = await terminal.operate(input, request.url === "/playground-guest-terminal");
        if (input.action === "open" && result?.id) markVerified();
        return respond(response, 200, result);
      } catch (error) {
        const status = error?.status || 502;
        if (status === 502 && input?.action === "open") {
          providerState = "unavailable";
          providerError = "The isolated terminal could not be initialized.";
        }
        if (status === 502 && !error?.terminal) console.error("playground terminal operation failed", { name: error?.name });
        return respond(response, status, { error: status === 502 && !error?.terminal ? "The isolated terminal is unavailable. Try again shortly." : error.message });
      }
    }
    if (request.method !== "POST" || request.url !== "/execute") return respond(response, 404, { error: "not found" });
    if (!authorized(request.headers.authorization)) return respond(response, 401, { error: "unauthorized" });
    if (active >= maxConcurrent) return respond(response, 429, { error: "execution capacity reached; retry shortly" });

    active += 1;
    try {
      const input = await readJSON(request);
      const result = await execute(input);
      markVerified();
      return respond(response, 200, result);
    } catch (error) {
      const status = error?.status || (error?.message?.startsWith("unsupported") || error?.message?.includes("submission") || error?.message?.includes("source file") || error?.message?.startsWith("mode") || error?.message?.startsWith("command") || error?.message?.startsWith("workspace") || error?.message?.startsWith("invalid") || error?.message?.startsWith("files") || error?.message?.startsWith("no ") ? 400 : 502);
      const message = error?.shell ? error.publicMessage : status === 502 ? publicExecutionError(error) : error.message;
      if (status === 502 && !error?.shell) {
        providerState = "unavailable";
        providerError = message;
      }
      console.error("execution failed", { name: error?.name, message: error?.message });
      return respond(response, status, { error: message });
    } finally {
      active -= 1;
    }
  });

  server.requestTimeout = 45_000;
  server.headersTimeout = 5_000;
  return server;
}

export function startWorker(env = process.env, { executorFactory = createExecutor, terminalFactory = createPlaygroundTerminal } = {}) {
  const port = Number.parseInt(env.PORT || "8090", 10);
  const token = env.EXECUTION_SERVICE_TOKEN || "";
  const maxConcurrent = Number.parseInt(env.MAX_CONCURRENT_EXECUTIONS || "10", 10);
  if (token.length < 32) throw new Error("EXECUTION_SERVICE_TOKEN must contain at least 32 characters");
  if (!Number.isInteger(maxConcurrent) || maxConcurrent < 1 || maxConcurrent > 100) throw new Error("MAX_CONCURRENT_EXECUTIONS must be between 1 and 100");
  const execute = executorFactory({
    apiKey: env.E2B_API_KEY,
    template: env.E2B_TEMPLATE_ID || "base",
    sandboxTimeoutMs: Number.parseInt(env.E2B_SANDBOX_TIMEOUT_MS || "30000", 10),
    commandTimeoutMs: Number.parseInt(env.E2B_COMMAND_TIMEOUT_MS || "10000", 10),
  });
  const terminal = terminalFactory({
    apiKey: env.E2B_API_KEY,
    template: env.E2B_TEMPLATE_ID || "base",
    capacity: Math.min(maxConcurrent, 4),
    sandboxFactory: (template, options) => Sandbox.create(template, options),
  });
  const server = createWorkerServer({ token, maxConcurrent, execute, terminal });
  server.listen(port, "0.0.0.0", () => console.log(`Gauntlex E2B worker listening on :${port}`));
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startWorker();
}
