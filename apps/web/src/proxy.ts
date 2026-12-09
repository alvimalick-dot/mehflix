import { NextResponse, type NextRequest } from "next/server";
import { AUTH_MODE, SESSION_COOKIE, USER_COOKIE, type SessionUser } from "@/lib/api/session-constants";

/**
 * Coarse route guard. The API is the real authority (it re-checks every token and role);
 * this only keeps signed-out or wrong-role visitors away from workspace screens.
 */
const AREA_ROLES: Record<string, SessionUser["roles"]> = {
  "/host": ["customer", "super_admin"],
  "/partner": ["vendor", "super_admin"],
  "/admin": ["reviewer", "super_admin"],
};

export function proxy(request: NextRequest) {
  if (AUTH_MODE !== "required") return NextResponse.next();

  const { pathname, search } = request.nextUrl;
  const area = Object.keys(AREA_ROLES).find((a) => pathname === a || pathname.startsWith(`${a}/`));
  if (!area) return NextResponse.next();

  // Vendors may open their onboarding before they have the vendor role.
  if (pathname === "/partner/onboarding" && request.cookies.get(SESSION_COOKIE)) return NextResponse.next();

  if (!request.cookies.get(SESSION_COOKIE)?.value) {
    const url = new URL("/sign-in", request.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }

  let roles: SessionUser["roles"] = [];
  try {
    roles = (JSON.parse(request.cookies.get(USER_COOKIE)?.value ?? "{}") as SessionUser).roles ?? [];
  } catch {
    /* unreadable cookie: let the API decide */
    return NextResponse.next();
  }
  if (!roles.some((r) => AREA_ROLES[area]!.includes(r))) {
    const url = new URL("/sign-in", request.url);
    url.searchParams.set("next", pathname + search);
    url.searchParams.set("reason", "role");
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/host/:path*", "/partner/:path*", "/admin/:path*"],
};
