/** Session cookies. Server-only: call from server components, actions or route handlers. */
import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { api } from "./client";
import { SESSION_COOKIE, USER_COOKIE, type SessionUser } from "./session-constants";

export type AuthResult = {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number | null; // unix seconds
  user: SessionUser & Record<string, unknown>;
};

const base = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

const KNOWN_ROLES = new Set<SessionUser["roles"][number]>([
  "customer",
  "vendor",
  "reviewer",
  "coordinator",
  "super_admin",
]);

/** Load the canonical account from the API once per server render request. */
export const getVerifiedSessionUser = cache(async (): Promise<SessionUser | null> => {
  try {
    const value: unknown = await api<unknown>("/api/auth/me", { auth: "required" });
    if (!value || typeof value !== "object") return null;

    const user = value as Record<string, unknown>;
    if (
      typeof user.id !== "string" ||
      typeof user.email !== "string" ||
      typeof user.displayName !== "string" ||
      !(typeof user.phone === "string" || user.phone === null) ||
      !Array.isArray(user.roles)
    ) {
      return null;
    }

    const roles = user.roles.filter(
      (role): role is SessionUser["roles"][number] =>
        typeof role === "string" && KNOWN_ROLES.has(role as SessionUser["roles"][number]),
    );

    return {
      id: user.id,
      email: user.email,
      phone: user.phone,
      displayName: user.displayName,
      roles,
    };
  } catch {
    return null;
  }
});

/** Verify a workspace session at render time; the API, never mf_user, decides access. */
export async function requireVerifiedSessionUser(
  allowedRoles?: readonly SessionUser["roles"][number][],
): Promise<SessionUser> {
  const user = await getVerifiedSessionUser();
  if (!user) redirect("/sign-in");
  if (allowedRoles && !allowedRoles.some((role) => user.roles.includes(role))) {
    redirect("/sign-in?reason=role");
  }
  return user;
}

export async function setSession(result: AuthResult) {
  const jar = await cookies();
  const now = Math.floor(Date.now() / 1000);
  const maxAge = result.expiresAt && result.expiresAt > now ? result.expiresAt - now : 60 * 60;
  const { id, email, phone, displayName, roles } = result.user;
  jar.set(SESSION_COOKIE, result.accessToken, { ...base, maxAge });
  jar.set(USER_COOKIE, JSON.stringify({ id, email, phone, displayName, roles } satisfies SessionUser), { ...base, maxAge });
}

export async function clearSession() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  jar.delete(USER_COOKIE);
}

/** Unsigned display hint for public pages only. Never use this result for authorization. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  if (!jar.get(SESSION_COOKIE)?.value) return null;
  const raw = jar.get(USER_COOKIE)?.value;
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SessionUser;
  } catch {
    return null;
  }
}
