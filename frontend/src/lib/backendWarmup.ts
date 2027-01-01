// One best-effort process-liveness request on visible production page visits.
// Intentionally independent of the normal API client: no auth headers, no
// dependency readiness checks, and no AI or execution-worker requests.
const RENDER_API_BASE = "https://gauntlex-np5w.onrender.com";
const HEALTH_URL = `${RENDER_API_BASE}/health`;
const PRODUCTION_HOST = "gauntlex.vercel.app";
const COOLDOWN_KEY = "gauntlex:backend-warmup-at";
const COOLDOWN_MS = 10 * 60 * 1000;
const AUTOMATED_VISITOR = /bot|crawler|spider|headless|facebookexternalhit|preview|lighthouse|slurp/i;
let started = false;

export function warmBackendOnVisit(
  production = import.meta.env?.PROD,
  configuredBase = import.meta.env?.VITE_API_BASE_URL,
): void {
  // Do not awaken an unused fallback service when production points elsewhere.
  const base = String(configuredBase ?? "").trim().replace(/\/$/, "");
  const normalizedBase = /^https?:\/\//i.test(base) ? base : `https://${base}`;
  if (normalizedBase !== RENDER_API_BASE) return;
  if (!production || typeof window === "undefined" || typeof document === "undefined") return;
  if (window.location.hostname !== PRODUCTION_HOST || window.top !== window) return;
  if (navigator.webdriver || AUTOMATED_VISITOR.test(navigator.userAgent)) return;
  if (started) return;
  started = true;

  function warmWhenVisible() {
    if (document.visibilityState !== "visible" ||
        (document as Document & { prerendering?: boolean }).prerendering) return;
    document.removeEventListener("visibilitychange", warmWhenVisible);
    document.removeEventListener("prerenderingchange", warmWhenVisible);

    // Share the cooldown across tabs and reloads; never schedule future pings.
    // If browser storage is unavailable, the module still sends at most once.
    try {
      const now = Date.now();
      const previous = Number(window.localStorage.getItem(COOLDOWN_KEY));
      if (previous > 0 && previous <= now && now - previous < COOLDOWN_MS) return;
      window.localStorage.setItem(COOLDOWN_KEY, String(now));
    } catch {
      // Storage can be blocked in private browsing. Warming is optional.
    }

    void fetch(HEALTH_URL, {
      method: "HEAD",
      mode: "no-cors",
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
      referrerPolicy: "no-referrer",
    }).catch(() => {
      // A cold, offline, or unavailable backend must not block the interface.
    });
  }

  document.addEventListener("visibilitychange", warmWhenVisible);
  document.addEventListener("prerenderingchange", warmWhenVisible);
  warmWhenVisible();
}
