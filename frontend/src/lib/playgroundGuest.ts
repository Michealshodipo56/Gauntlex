import { apiFetch } from "./api";

type Grant = { token: string; expiresAt: number };
const key = "gauntlex.playground.guest.v1";
export const guestTerminalRoute = "/api/playground/guest/terminal";
let current: Grant | undefined;
let pending: Promise<string> | undefined;

function isLive(grant: Grant | undefined): grant is Grant {
  return Boolean(grant && /^[A-Za-z0-9_-]{43}$/.test(grant.token) && grant.expiresAt > Date.now());
}

function savedGrant(): Grant | undefined {
  try {
    const item = JSON.parse(sessionStorage.getItem(key) || "null") as Grant | null;
    return item && isLive(item) ? item : undefined;
  } catch {
    return undefined;
  }
}

export function invalidateGuestGrant(token: string) {
  if (current?.token === token) current = undefined;
  try {
    if (savedGrant()?.token === token) sessionStorage.removeItem(key);
  } catch { /* optional browser storage */ }
}

export function getCurrentPlaygroundGuestToken(): string | undefined {
  if (!isLive(current)) current = savedGrant();
  return isLive(current) ? current.token : undefined;
}

export function getPlaygroundGuestToken(): Promise<string> {
  const token = getCurrentPlaygroundGuestToken();
  if (token) return Promise.resolve(token);
  pending ??= apiFetch<Grant>("/api/playground/guest", null, { method: "POST", body: "{}" }).then(result => {
    if (!isLive(result)) throw new Error("The playground did not return valid guest access.");
    current = result;
    try { sessionStorage.setItem(key, JSON.stringify(result)); }
    catch { /* optional browser storage */ }
    return result.token;
  }).finally(() => { pending = undefined; });
  return pending;
}
