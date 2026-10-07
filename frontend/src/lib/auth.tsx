import { createAuthClient } from "@neondatabase/auth";
import { BetterAuthReactAdapter } from "@neondatabase/auth/react/adapters";
import type { ReactNode } from "react";

export const NEON_AUTH_URL = (import.meta.env.VITE_NEON_AUTH_URL || "").replace(/\/$/, "");

// A syntactically valid fallback keeps module initialization deterministic.
// main.tsx blocks the application before this client is used when the real URL
// is absent.
export const authClient = createAuthClient(NEON_AUTH_URL || "http://localhost.invalid/auth", {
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
  const fullName = user.name || user.email.split("@")[0] || "Learner";
  return {
    id: user.id,
    fullName,
    firstName: fullName.split(/\s+/)[0] || fullName,
    username: user.email.split("@")[0] || "learner",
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
  const session = authResultData(await authClient.getSession()) as {
    session?: { token?: string };
  } | null;
  return session?.session?.token || null;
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
  const user = mapUser((session.data as { user?: SessionUser } | null)?.user);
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
