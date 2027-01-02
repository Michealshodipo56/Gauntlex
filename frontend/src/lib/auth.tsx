import { createAuthClient } from "@neondatabase/auth";
import { BetterAuthReactAdapter } from "@neondatabase/auth/react/adapters";
import { useMemo, type ReactNode } from "react";

export const NEON_AUTH_URL = (import.meta.env.VITE_NEON_AUTH_URL || "").replace(/\/$/, "");

// A syntactically valid fallback keeps module initialization deterministic.
// main.tsx blocks the application before this client is used when the real URL
// is absent.
const authURL = NEON_AUTH_URL || "http://localhost.invalid/auth";
export const authClient = createAuthClient(authURL, {
  adapter: BetterAuthReactAdapter(),
});

type AuthResult<T> = {
  data?: T | null;
  error?: { message?: string; code?: string } | null;
};

export function authResultData<T>(result: AuthResult<T>): T | null {
  if (result.error) throw new Error(result.error.message || result.error.code || "Authentication request failed.");
  return result.data ?? null;
}

type SessionUser = {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  createdAt?: Date | string;
};

export type GauntlexUser = {
  id: string;
  fullName: string;
  firstName: string;
  username: string;
  imageUrl: string;
  createdAt?: Date | string;
  primaryEmailAddress: { emailAddress: string };
  update: (input: { firstName: string; lastName?: string }) => Promise<unknown>;
  setProfileImage: (input: { file: File }) => Promise<string>;
  delete: () => Promise<unknown>;
};

function fileAsDataURL(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error || new Error("Unable to read profile image."));
    reader.readAsDataURL(file);
  });
}

function mapUser(user: SessionUser | undefined): GauntlexUser | null {
  if (!user) return null;
  const fullName = user.name || "Learner";
  return {
    id: user.id,
    fullName,
    firstName: fullName.split(/\s+/)[0] || fullName,
    // The real username belongs to the Gauntlex profile, not the email address.
    username: "",
    imageUrl: user.image || "",
    createdAt: user.createdAt,
    primaryEmailAddress: { emailAddress: user.email },
    update: async ({ firstName, lastName }) => authResultData(await authClient.updateUser({ name: [firstName, lastName].filter(Boolean).join(" ") })),
    setProfileImage: async ({ file }) => {
      const image = await fileAsDataURL(file);
      authResultData(await authClient.updateUser({ image }));
      return image;
    },
    delete: async () => authResultData(await authClient.deleteUser()),
  };
}

export async function getAuthToken() {
  // Fetch Neon's dedicated short-lived JWT. The session object's token is an
  // opaque Better Auth session credential and cannot be verified with JWKS.
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 30_000);
  let response: Response;
  try {
    response = await fetch(`${authURL}/token`, {
      method: "GET",
      credentials: "include",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
  } catch (error) {
    if (controller.signal.aborted) throw new Error("Authentication took too long. Please retry.");
    throw error;
  } finally { window.clearTimeout(timer); }
  if (response.status === 401) return null;
  if (!response.ok) throw new Error("Unable to create a Neon access token.");
  const data = await response.json() as { token?: string };
  const token = data.token || null;
  if (token && token.split(".").length !== 3) {
    throw new Error("Neon Auth returned an invalid access token.");
  }
  return token;
}

export function useAuth() {
  const session = authClient.useSession();
  const user = mapUser((session.data as { user?: SessionUser } | null)?.user);
  return {
    isLoaded: !session.isPending,
    isSignedIn: Boolean(user),
    userId: user?.id || null,
    getToken: getAuthToken,
  };
}

export function useUser() {
  const session = authClient.useSession();
  const source = (session.data as { user?: SessionUser } | null)?.user;
  const { id, name, email, image, createdAt } = source || {};
  const user = useMemo(() => id ? mapUser({ id, name: name || "", email: email || "", image, createdAt }) : null, [id, name, email, image, createdAt]);
  return { isLoaded: !session.isPending, isSignedIn: Boolean(user), user };
}

export function useAuthActions() {
  return {
    signOut: async (options?: { redirectUrl?: string }) => {
      authResultData(await authClient.signOut());
      window.location.assign(options?.redirectUrl || "/");
    },
    openUserProfile: () => window.location.assign("/settings"),
  };
}

export function SignedIn({ children }: { children: ReactNode }) {
  return useAuth().isSignedIn ? children : null;
}

export function SignedOut({ children }: { children: ReactNode }) {
  const auth = useAuth();
  return auth.isLoaded && !auth.isSignedIn ? children : null;
}
