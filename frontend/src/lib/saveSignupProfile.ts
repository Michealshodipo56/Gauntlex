import type { SignupDraft } from "./learningPaths";
import { normalizeUsername, usernamePattern } from "./signupUsername";

type Api = <T>(path: string, init?: RequestInit) => Promise<T>;

export async function saveSignupProfile(api: Api, draft: SignupDraft) {
  const first = draft.firstName.trim(), last = draft.lastName.trim();
  const username = normalizeUsername(draft.username);
  if (!first || !last || first.length > 80 || last.length > 80 || !usernamePattern.test(username))
    throw new Error("Enter both names and a username of 3–30 letters, numbers, or underscores.");
  const current = await api<Record<string, unknown>>("/api/me/profile");
  await api("/api/me/profile", {
    method: "PUT",
    body: JSON.stringify({ ...current, displayName: `${first} ${last}`, username }),
  });
}
