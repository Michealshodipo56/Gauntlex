import { timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import { createExecutor, limits } from "./execution.mjs";

const port = Number.parseInt(process.env.PORT || "8090", 10);
const token = process.env.EXECUTION_SERVICE_TOKEN || "";
const maxConcurrent = Number.parseInt(process.env.MAX_CONCURRENT_EXECUTIONS || "10", 10);
const maxBodyBytes = limits.maxRequestBytes + 32_000;

if (token.length < 32) throw new Error("EXECUTION_SERVICE_TOKEN must contain at least 32 characters");
if (!Number.isInteger(maxConcurrent) || maxConcurrent < 1 || maxConcurrent > 100) throw new Error("MAX_CONCURRENT_EXECUTIONS must be between 1 and 100");

const execute = createExecutor({
  apiKey: process.env.E2B_API_KEY,
  template: process.env.E2B_TEMPLATE_ID || "base",
  sandboxTimeoutMs: Number.parseInt(process.env.E2B_SANDBOX_TIMEOUT_MS || "30000", 10),
  commandTimeoutMs: Number.parseInt(process.env.E2B_COMMAND_TIMEOUT_MS || "10000", 10),
});

let active = 0;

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
  if (request.method === "GET" && request.url === "/health") {
    return respond(response, 200, { status: "ok", provider: "e2b" });
  }
  if (request.method !== "POST" || request.url !== "/execute") return respond(response, 404, { error: "not found" });
  if (!authorized(request.headers.authorization)) return respond(response, 401, { error: "unauthorized" });
  if (active >= maxConcurrent) return respond(response, 429, { error: "execution capacity reached; retry shortly" });

  active += 1;
  try {
    const input = await readJSON(request);
    const result = await execute(input);
    return respond(response, 200, result);
  } catch (error) {
    const status = error?.status || (error?.message?.startsWith("unsupported") || error?.message?.includes("submission") || error?.message?.includes("source file") || error?.message?.startsWith("mode") || error?.message?.startsWith("files") || error?.message?.startsWith("no ") ? 400 : 502);
    const message = status === 502 ? "The secure execution service could not complete this run." : error.message;
    console.error("execution failed", { name: error?.name, message: error?.message });
    return respond(response, status, { error: message });
  } finally {
    active -= 1;
  }
});

server.requestTimeout = 45_000;
server.headersTimeout = 5_000;
server.listen(port, "0.0.0.0", () => console.log(`Gauntlex E2B worker listening on :${port}`));
