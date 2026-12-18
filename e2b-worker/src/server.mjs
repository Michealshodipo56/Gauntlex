import { timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import { createExecutor, limits } from "./execution.mjs";
import { Sandbox } from "e2b";
import { createPlaygroundTerminal } from "./playground.mjs";

const port = Number.parseInt(process.env.PORT || "8090", 10);
const token = process.env.EXECUTION_SERVICE_TOKEN || "";
const maxConcurrent = Number.parseInt(process.env.MAX_CONCURRENT_EXECUTIONS || "10", 10);
const maxBodyBytes = Math.max(limits.maxRequestBytes + 32_000, 900_000);

if (token.length < 32) throw new Error("EXECUTION_SERVICE_TOKEN must contain at least 32 characters");
if (!Number.isInteger(maxConcurrent) || maxConcurrent < 1 || maxConcurrent > 100) throw new Error("MAX_CONCURRENT_EXECUTIONS must be between 1 and 100");

const execute = createExecutor({
  apiKey: process.env.E2B_API_KEY,
  template: process.env.E2B_TEMPLATE_ID || "base",
  sandboxTimeoutMs: Number.parseInt(process.env.E2B_SANDBOX_TIMEOUT_MS || "30000", 10),
  commandTimeoutMs: Number.parseInt(process.env.E2B_COMMAND_TIMEOUT_MS || "10000", 10),
});

// Hosted playground terminals use E2B directly, with no fallback to host execution.
const terminal = createPlaygroundTerminal({
  apiKey: process.env.E2B_API_KEY,
  template: process.env.E2B_TEMPLATE_ID || "base",
  capacity: Math.min(maxConcurrent, 4),
  sandboxFactory: (template, options) => Sandbox.create(template, options),
});

let active = 0;
let providerReady = false;
let providerCheckInFlight = null;
let providerError = "E2B readiness has not completed.";
let providerCheckedAt = 0;

async function checkProviderReadiness() {
  if (providerCheckInFlight) return providerCheckInFlight;
  providerCheckInFlight = (async () => {
    try {
      const result = await execute({ language: "javascript", mode: "run", files: { "main.js": "console.log('gauntlex-ready')\n" } });
      providerReady = result.exitCode === 0 && !result.timedOut && result.stdout.includes("gauntlex-ready");
      providerError = providerReady ? "" : "The E2B runtime did not complete its readiness program.";
    } catch (error) {
      providerReady = false;
      providerError = publicExecutionError(error);
      console.error("E2B readiness failed", { name: error?.name, message: error?.message });
    } finally {
      providerCheckedAt = Date.now();
      providerCheckInFlight = null;
    }
    return providerReady;
  })();
  return providerCheckInFlight;
}

function authorized(header = "") {
  if (!header.startsWith("Bearer ")) return false;
  const supplied = Buffer.from(header.slice(7));
  const expected = Buffer.from(token);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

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

const server = createServer(async (request, response) => {
  if ((request.method === "GET" || request.method === "HEAD") && request.url === "/health") {
    if (request.method === "HEAD") {
      response.writeHead(200, { "cache-control": "no-store" });
      return response.end();
    }
    return respond(response, 200, { status: "ok", provider: "e2b" });
  }
  if ((request.method === "GET" || request.method === "HEAD") && request.url === "/ready") {
    if (!providerReady && !providerCheckInFlight && Date.now() - providerCheckedAt > 60_000) void checkProviderReadiness();
    if (!providerReady) {
      if (request.method === "HEAD") {
        response.writeHead(503, { "cache-control": "no-store" });
        return response.end();
      }
      return respond(response, 503, { status: "not_ready", error: providerError });
    }
    if (request.method === "HEAD") {
      response.writeHead(200, { "cache-control": "no-store" });
      return response.end();
    }
    return respond(response, 200, { status: "ready", provider: "e2b" });
  }
  if (request.method === "POST" && (request.url === "/playground-terminal" || request.url === "/playground-guest-terminal")) {
    if (!authorized(request.headers.authorization)) return respond(response, 401, { error: "unauthorized" });
    try {
      return respond(response, 200, await terminal.operate(await readJSON(request), request.url === "/playground-guest-terminal"));
    } catch (error) {
      const status = error?.status || 502;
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
    providerReady = true;
    providerError = "";
    providerCheckedAt = Date.now();
    return respond(response, 200, result);
  } catch (error) {
    const status = error?.status || (error?.message?.startsWith("unsupported") || error?.message?.includes("submission") || error?.message?.includes("source file") || error?.message?.startsWith("mode") || error?.message?.startsWith("command") || error?.message?.startsWith("workspace") || error?.message?.startsWith("invalid") || error?.message?.startsWith("files") || error?.message?.startsWith("no ") ? 400 : 502);
    const message = error?.shell ? error.publicMessage : status === 502 ? publicExecutionError(error) : error.message;
    if (status === 502 && !error?.shell) {
      providerReady = false;
      providerError = message;
      providerCheckedAt = Date.now();
    }
    console.error("execution failed", { name: error?.name, message: error?.message });
    return respond(response, status, { error: message });
  } finally {
    active -= 1;
  }
});

server.requestTimeout = 45_000;
server.headersTimeout = 5_000;
server.listen(port, "0.0.0.0", () => {
  console.log(`Gauntlex E2B worker listening on :${port}`);
  void checkProviderReadiness();
});
