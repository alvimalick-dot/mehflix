/** Cookie names shared by the proxy (edge) and server code. Keep this file free of server-only imports. */
export const SESSION_COOKIE = "mf_at";
export const USER_COOKIE = "mf_user";

export type SessionUser = {
  id: string;
  email: string;
  phone: string | null;
  displayName: string;
  roles: ("customer" | "vendor" | "reviewer" | "super_admin")[];
};

/** "required": workspaces need a session. "optional": signed-out visitors see demo data (local development). */
export const AUTH_MODE: "required" | "optional" =
  process.env.MEHFLIX_AUTH_MODE === "optional" ? "optional" : "required";

/** Where a user lands after signing in, by their strongest role. */
export function homeFor(roles: SessionUser["roles"]): string {
  if (roles.includes("super_admin") || roles.includes("reviewer")) return "/admin";
  if (roles.includes("vendor")) return "/partner";
  return "/host";
}

/** Only allow same-site relative redirects (blocks `//evil.com` and absolute URLs). */
export function safeNext(next: string | null | undefined): string | undefined {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return undefined;
  return next;
}
