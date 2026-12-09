/** Cookie names shared by the proxy (edge) and server code. Keep this file free of server-only imports. */
export const SESSION_COOKIE = "mf_at";
export const USER_COOKIE = "mf_user";

export type SessionUser = {
  id: string;
  email: string;
  phone: string | null;
  displayName: string;
  roles: ("customer" | "vendor" | "reviewer" | "coordinator" | "super_admin")[];
};

/** Where a user lands after signing in, by their strongest role. */
export function homeFor(roles: SessionUser["roles"]): string {
  if (roles.includes("super_admin") || roles.includes("reviewer")) return "/admin";
  if (roles.includes("coordinator")) return "/team/plans";
  if (roles.includes("vendor")) return "/partner";
  return "/host";
}

const NEXT_PREFIXES = ["/host", "/plan", "/search", "/vendors", "/browse", "/partner", "/admin", "/team", "/marketplace"];

/**
 * Only allow same-site paths into known areas. Rejects control characters, `//host`, `/\host`,
 * anything that resolves to another origin, and paths outside the app's areas.
 */
export function safeNext(next: string | null | undefined): string | undefined {
  if (!next || next.length > 512 || !next.startsWith("/") || /[\u0000-\u001f\u007f\\]/.test(next)) return undefined;
  let url: URL;
  try {
    url = new URL(next, "http://mehflix.invalid");
  } catch {
    return undefined;
  }
  if (url.origin !== "http://mehflix.invalid") return undefined;
  if (!NEXT_PREFIXES.some((p) => url.pathname === p || url.pathname.startsWith(`${p}/`))) return undefined;
  return url.pathname + url.search;
}
