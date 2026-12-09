/** Session cookies. Server-only: call from server components, actions or route handlers. */
import { cookies } from "next/headers";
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

/** The signed-in user as of sign-in (no API round-trip). Null when signed out. */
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
