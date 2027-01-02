export function resolveApiBaseUrl(raw: string | undefined): string {
  const value = String(raw ?? "").trim().replace(/\/$/, "");
  if (!value) return "http://localhost:8080";
  if (/^https?:\/\//i.test(value)) return value;
  // Host-only values are treated as relative URLs by fetch(), which makes the
  // SPA return HTML and JSON.parse fail after sign-in.
  return `https://${value}`;
}

const API_BASE_URL = resolveApiBaseUrl(import.meta.env?.VITE_API_BASE_URL);
let lastBackendResponseAt = 0;

export function requestTimeoutMs(path: string, method = "GET", apiBase = API_BASE_URL, now = Date.now(), lastResponseAt = lastBackendResponseAt) {
  const long = path === "/api/me/export" || path === "/api/guide" || path === "/api/execute" || path === "/api/submissions" ||
    /^\/api\/submissions\/[^/]+\/audit-session$/.test(path) ||
    /^\/api\/audit-sessions\/[^/]+\/answers$/.test(path) ||
    /^\/api\/courses\/[^/]+\/units\/[^/]+\/(check|terminal|complete)$/.test(path) ||
    /^\/api\/playground\/(?:guest\/)?terminal$/.test(path) ||
    (method === "PUT" && /^\/api\/playground\/(?:guest\/)?terminal\//.test(path));
  // A sleeping Render process may need about a minute before serving a normal
  // request. Never retry a mutation automatically; merely allow its first response.
  const coldRender = /^https:\/\/[^/]+\.onrender\.com(?:\/|$)/i.test(apiBase) &&
    (!lastResponseAt || now - lastResponseAt > 10 * 60_000);
  return coldRender ? (long ? 100_000 : 75_000) : (long ? 60_000 : 15_000);
}

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/**
 * Thin fetch wrapper. Pass the Neon Auth JWT as `token` so every
 * request carries `Authorization: Bearer <jwt>` for the Go backend's
 * server-side authentication middleware.
 */
export async function apiFetch<T>(
  path: string,
  token: string | null,
  init: RequestInit = {},
): Promise<T> {
  const controller = new AbortController();
  const timeoutMs = requestTimeoutMs(path, init.method);
  let timedOut = false;
  const timeout = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const abort = () => controller.abort();
  if (init.signal?.aborted) abort();
  else init.signal?.addEventListener("abort", abort, { once: true });

  let res: Response;
  let body: string;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    });
    body = await res.text();
    if (res.status < 500) lastBackendResponseAt = Date.now();
  } catch (error) {
    if (timedOut) {
      throw new ApiError(408, "The request took too long. Please retry.");
    }
    throw error;
  } finally {
    window.clearTimeout(timeout);
    init.signal?.removeEventListener("abort", abort);
  }

  if (!res.ok) {
    const message = body && !/^\s*</.test(body) ? body : (res.statusText || "Request failed.");
    throw new ApiError(res.status, message);
  }

  if (res.status === 204 || !body) {
    return undefined as T;
  }

  try {
    return JSON.parse(body) as T;
  } catch {
    throw new ApiError(res.status, "The Gauntlex API returned an unexpected response. Please retry.");
  }
}
