/**
 * Server-side HTTP client for the Mehflix Express API.
 *
 * Only import this from server components, route handlers and server actions:
 * it reads the session cookie, and the access token never reaches the browser.
 */
import { cookies, headers } from "next/headers";
import { SESSION_COOKIE } from "./session-constants";
import { API_URL } from "./config";

export { API_URL } from "./config";
const TIMEOUT_MS = Number(process.env.MEHFLIX_API_TIMEOUT_MS ?? 8000);

/** Error returned by the API (`{ error, details? }`) or by the network. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
  /** 0 = could not reach the API at all. */
  get isNetwork() {
    return this.status === 0;
  }
  get isAuth() {
    return this.status === 401 || this.status === 403;
  }
}

type Query = Record<string, string | number | boolean | undefined | null>;

export type ApiRequest = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  query?: Query;
  body?: unknown;
  /** "required": throw 401 locally when signed out. "optional": send token if present. "none": never send it. */
  auth?: "required" | "optional" | "none";
  /** Explicit token (used right after sign-in, before the cookie round-trips). */
  token?: string;
  /** Next.js fetch cache revalidation in seconds for public data; default no-store. */
  revalidate?: number;
};

export async function getAccessToken(): Promise<string | undefined> {
  const jar = await cookies();
  return jar.get(SESSION_COOKIE)?.value || undefined;
}

/**
 * Proves to the API that the call comes from this website (MEHFLIX_PROXY_KEY) and, for
 * per-visitor calls, whose request it is, so the API rate-limits each visitor separately.
 */
async function visitorHeaders(withVisitorIp: boolean): Promise<Record<string, string>> {
  const key = process.env.MEHFLIX_PROXY_KEY;
  if (!key) return {};
  const out: Record<string, string> = { "X-Mehflix-Proxy-Key": key };
  if (!withVisitorIp) return out;
  try {
    const h = await headers();
    const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim();
    if (ip) out["X-Mehflix-Client-Ip"] = ip;
  } catch {
    // Outside a request (build time): no visitor to forward.
  }
  return out;
}

export async function api<T>(path: string, req: ApiRequest = {}): Promise<T> {
  const { method = "GET", query, body, auth = "optional", revalidate } = req;

  const url = new URL(API_URL + (path.startsWith("/") ? path : `/${path}`));
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
    }
  }

  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";

  if (auth !== "none") {
    const token = req.token ?? (await getAccessToken());
    if (token) headers.Authorization = `Bearer ${token}`;
    else if (auth === "required") throw new ApiError(401, "Sign in to continue.");
  }

  const cached = revalidate !== undefined && method === "GET" && !headers.Authorization;
  // Every visitor reaches the API through this server, so tell the API who the visitor
  // is; it trusts this only with the shared key. Cached public reads are shared by all
  // visitors, so they carry only the key (no visitor IP) and the cache stays shared.
  Object.assign(headers, await visitorHeaders(!cached));

  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      ...(cached ? { next: { revalidate } } : { cache: "no-store" as const }),
    });
  } catch (err) {
    const reason = err instanceof Error && err.name === "TimeoutError" ? "timed out" : "is unreachable";
    throw new ApiError(0, `The Mehflix API ${reason} (${API_URL}).`);
  }

  if (res.status === 204) return undefined as T;

  const text = await res.text();
  let data: unknown = undefined;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!res.ok) {
    const obj = (data && typeof data === "object" ? data : {}) as { error?: unknown; message?: unknown; details?: unknown };
    const message =
      typeof obj.error === "string" ? obj.error : typeof obj.message === "string" ? obj.message : `Request failed (${res.status}).`;
    throw new ApiError(res.status, message, obj.details);
  }

  return data as T;
}

/** Turn API validation details (zod flatten or issue arrays) into a readable string for forms. */
export function describeApiError(err: unknown): string {
  if (!(err instanceof ApiError)) return "Something went wrong. Try again.";
  if (err.isNetwork) return "Can’t reach Mehflix right now. Check your connection and try again.";
  // The API passes through low-level errors from its own upstreams (e.g. Supabase Auth offline → "fetch failed").
  if (/fetch failed|ECONNREFUSED|ETIMEDOUT|socket hang up|network/i.test(err.message)) {
    return "This service is unavailable right now. Try again in a few minutes.";
  }
  // Validation failures arrive as zod's flatten(): { formErrors: string[], fieldErrors: Record<string, string[]> }
  const d = err.details as
    | { formErrors?: string[]; fieldErrors?: Record<string, string[] | undefined> }
    | { message?: string }[]
    | undefined;
  if (d && !Array.isArray(d)) {
    const first = d.formErrors?.[0] ?? Object.values(d.fieldErrors ?? {}).flat()[0];
    if (first) return first;
  }
  if (Array.isArray(d) && d[0]?.message) return d[0].message;
  return err.message;
}
