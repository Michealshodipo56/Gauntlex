type Api = <T>(path: string, init?: RequestInit) => Promise<T>;
export interface LearningSelection {
  activePath: string;
  enrolledPaths: string[];
}
interface SignupProfile {
  firstName: string;
  lastName: string;
  username: string;
}
const endpointMissing = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "status" in error &&
  error.status === 404;

// Frontend and backend deployments may finish at different times. The older
// API already supports Gauntlex Core, so a missing new route must not lock it out.
export async function loadLearningSelection(
  api: Api,
  needsSelection = false,
): Promise<LearningSelection> {
  try {
    const value = await api<Partial<LearningSelection>>(
      "/api/me/learning-paths",
    );
    return {
      activePath: value.activePath || "",
      enrolledPaths:
        value.enrolledPaths || (value.activePath ? [value.activePath] : []),
    };
  } catch (error) {
    if (!endpointMissing(error)) throw error;
    const activePath = needsSelection ? "" : "full-stack";
    return { activePath, enrolledPaths: activePath ? [activePath] : [] };
  }
}

export async function saveLearningSelection(
  api: Api,
  path: string,
  profile?: SignupProfile | null,
): Promise<LearningSelection> {
  if (path !== "full-stack" && path !== "typescript" && path !== "python")
    throw new Error("This curriculum is coming soon.");
  if (
    profile &&
    (!profile.firstName.trim() ||
      !profile.lastName.trim() ||
      !/^[a-zA-Z0-9_]{3,30}$/.test(profile.username.trim()))
  ) {
    throw new Error(
      "Enter both names and a username of 3–30 letters, numbers, or underscores.",
    );
  }
  try {
    return await api<LearningSelection>("/api/me/learning-paths", {
      method: "PUT",
      body: JSON.stringify({ path, ...(profile || {}) }),
    });
  } catch (error) {
    if (!endpointMissing(error)) throw error;
    // Gauntlex Core is the only available choice on the older API. It needs no
    // separate enrollment, but signup details still belong in the account.
    if (profile) {
      const current = await api<Record<string, unknown>>("/api/me/profile");
      await api("/api/me/profile", {
        method: "PUT",
        body: JSON.stringify({
          ...current,
          displayName: `${profile.firstName.trim()} ${profile.lastName.trim()}`,
          username: profile.username.trim().toLowerCase(),
        }),
      });
    }
    if (path !== "full-stack")
      throw new Error(
        "The server must be updated before this focused course can be selected.",
      );
    return { activePath: "full-stack", enrolledPaths: ["full-stack"] };
  }
}
