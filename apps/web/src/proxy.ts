import { NextResponse, type NextRequest } from "next/server";
import { API_URL } from "@/lib/api/config";
import { SESSION_COOKIE, type SessionUser } from "@/lib/api/session-constants";
import { buildCsp } from "@/lib/security-headers";

/**
 * Protect workspace routes using the API's verified account roles before rendering a page.
 */
const AREA_ROLES: Record<string, SessionUser["roles"]> = {
  "/host": ["customer", "super_admin"],
  "/partner": ["vendor", "super_admin"],
  "/admin": ["reviewer", "super_admin"],
  "/team": ["coordinator", "super_admin"],
};

const KNOWN_ROLES = new Set<SessionUser["roles"][number]>([
  "customer",
  "vendor",
  "reviewer",
  "coordinator",
  "super_admin",
]);

function signIn(request: NextRequest, pathname: string, search: string, reason?: string) {
  const url = new URL("/sign-in", request.url);
  url.searchParams.set("next", pathname + search);
  if (reason) url.searchParams.set("reason", reason);
  return NextResponse.redirect(url);
}

/**
 * Every page gets a per-request nonce Content-Security-Policy; workspace pages are
 * also checked against the API before they render.
 */
export async function proxy(request: NextRequest) {
  const denied = await guardWorkspace(request);
  if (denied) return denied;

  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp(nonce, process.env.NODE_ENV !== "production");
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

/** Same proof as lib/api/client.ts: the call is from this website, on behalf of this visitor. */
function websiteHeaders(request: NextRequest): Record<string, string> {
  const key = process.env.MEHFLIX_PROXY_KEY;
  if (!key) return {};
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip")?.trim();
  return ip ? { "X-Mehflix-Proxy-Key": key, "X-Mehflix-Client-Ip": ip } : { "X-Mehflix-Proxy-Key": key };
}

/** Returns a redirect/503 when the visitor may not open a workspace page, otherwise null. */
async function guardWorkspace(request: NextRequest): Promise<NextResponse | null> {
  const { pathname, search } = request.nextUrl;
  const area = Object.keys(AREA_ROLES).find((a) => pathname === a || pathname.startsWith(`${a}/`));
  if (!area) return null;

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return signIn(request, pathname, search);

  // Roles in mf_user are only a display hint: the cookie is unsigned and editable.
  // Ask the API to authenticate mf_at and return the account's current roles.
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/auth/me`, {
      headers: { Accept: "application/json", Authorization: `Bearer ${token}`, ...websiteHeaders(request) },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    // Fail closed while keeping API outages distinct from bad credentials.
    return new NextResponse("Unable to verify your session. Please try again shortly.", { status: 503 });
  }

  if (response.status === 401 || response.status === 403 || response.status === 404) {
    return signIn(request, pathname, search);
  }

  if (!response.ok) {
    return new NextResponse("Unable to verify your session. Please try again shortly.", { status: 503 });
  }

  let roles: SessionUser["roles"];
  try {
    const user: unknown = await response.json();
    const rawRoles = (user as { roles?: unknown } | null)?.roles;
    if (!Array.isArray(rawRoles)) throw new Error("Invalid session response");
    roles = rawRoles.filter((role): role is SessionUser["roles"][number] =>
      typeof role === "string" && KNOWN_ROLES.has(role as SessionUser["roles"][number]),
    );
  } catch {
    return new NextResponse("Unable to verify your session. Please try again shortly.", { status: 503 });
  }

  // Vendor onboarding is intentionally available to any authenticated account.
  if (pathname === "/partner/onboarding") {
    return roles.length ? null : signIn(request, pathname, search);
  }

  if (!roles.some((role) => AREA_ROLES[area]!.includes(role))) {
    return signIn(request, pathname, search, "role");
  }

  return null;
}

export const config = {
  // All pages (for the CSP) except API routes, build assets and plain static files.
  matcher: ["/((?!api/|_next/static|_next/image|favicon.ico|.*\.(?:svg|png|jpg|jpeg|webp|gif|ico|txt|xml|webmanifest)$).*)"],
};
