import { ApiError, apiFetch } from "./api";

export const usernamePattern = /^[a-zA-Z0-9_]{3,30}$/;
export const usernameTakenMessage = "That username is already taken. Please choose another.";
export const normalizeUsername = (value: string) => value.trim().toLowerCase();

export async function checkSignupUsername(raw: string, signal?: AbortSignal): Promise<"available" | "taken" | "unavailable"> {
  const username = normalizeUsername(raw);
  if (!usernamePattern.test(username))
    throw new Error("Use 3–30 letters, numbers, or underscores.");
  try {
    const result = await apiFetch<{ available: boolean }>("/api/signup/username-availability", null, {
      method: "POST", body: JSON.stringify({ username }), signal,
    });
    if (typeof result?.available !== "boolean") throw new Error("Invalid username check response.");
    return result.available ? "available" : "taken";
  } catch (error) {
    // The previous Oracle API has no public lookup. Existing signups can
    // continue; the signed-in profile form is still the authority before enrollment.
    if (error instanceof ApiError && (error.status === 404 ||
      (error.status === 401 && error.message.trim() === "missing bearer token"))) return "unavailable";
    throw error;
  }
}
