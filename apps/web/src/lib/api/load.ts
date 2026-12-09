/**
 * Load data from the API. `loadOrError` never invents data: on failure the page gets a readable
 * message to show in `<LoadError>` (`error.isAuth` tells the page the session was not accepted).
 */
import { redirect } from "next/navigation";
import { ApiError, describeApiError, getAccessToken } from "./client";

export type LoadResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ApiError | Error; message: string };

type LoadOptions = {
  /** Path to come back to: a 401 (signed out / expired session) redirects to sign-in instead of showing an error. */
  signInNext?: string;
};

export async function loadOrError<T>(fetcher: () => Promise<T>, opts: LoadOptions = {}): Promise<LoadResult<T>> {
  try {
    return { ok: true, data: await fetcher() };
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.status === 401 && opts.signInNext) redirect(`/sign-in?next=${encodeURIComponent(opts.signInNext)}`);
      if (!err.isNetwork) console.warn(`[mehflix api] ${err.status}: ${err.message}`);
      const message =
        err.status === 401 ? "Your session has ended. Sign in again to continue." : err.status === 403 ? "Your account doesn’t have access to this page." : describeApiError(err);
      return { ok: false, error: err, message };
    }
    // Rethrow Next.js control-flow errors (redirect / notFound) untouched.
    if (err && typeof err === "object" && "digest" in err && typeof (err as { digest?: unknown }).digest === "string" && /^NEXT_/.test((err as { digest: string }).digest)) throw err;
    console.error("[mehflix api] could not read API response:", err);
    const error = err instanceof Error ? err : new Error(String(err));
    return { ok: false, error, message: "We couldn’t read the response from Mehflix. Try again in a moment." };
  }
}

export type Source = "api" | "demo";

export type Loaded<T> = {
  data: T;
  source: Source;
  /** Why demo data is showing. */
  reason?: string;
};

type Options = {
  /** Endpoint needs a signed-in user. Signed out → demo data. */
  needsAuth?: boolean;
};

export async function load<T>(fetcher: () => Promise<T>, demo: T | (() => T), opts: Options = {}): Promise<Loaded<T>> {
  const fallback = () => (typeof demo === "function" ? (demo as () => T)() : demo);

  if (opts.needsAuth && !(await getAccessToken())) {
    return { data: fallback(), source: "demo", reason: "Signed out — showing demo data." };
  }

  try {
    return { data: await fetcher(), source: "api" };
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.isAuth) throw err; // let the page redirect / show an auth error
      const reason = err.isNetwork
        ? "API offline — showing demo data."
        : err.isAuth
          ? "Session not accepted by the API — showing demo data."
          : `API error ${err.status}: ${err.message} — showing demo data.`;
      if (!err.isNetwork) console.warn(`[mehflix api] ${reason}`);
      return { data: fallback(), source: "demo", reason };
    }
    // An adapter threw: the API response shape changed. Fall back but make it loud in the server log.
    console.error("[mehflix api] could not adapt API response:", err);
    return { data: fallback(), source: "demo", reason: "API response changed shape — showing demo data." };
  }
}

/** Convert API minor units (paisa, number or decimal string) to whole rupees. */
export function rupees(minor: number | string | null | undefined): number {
  if (minor === null || minor === undefined || minor === "") return 0;
  const n = typeof minor === "string" ? Number(minor) : minor;
  return Number.isFinite(n) ? Math.round(n / 100) : 0;
}

/** Read a field that may move or be renamed while the API evolves: first defined key wins. */
export function pick<T = unknown>(obj: unknown, ...keys: string[]): T | undefined {
  if (!obj || typeof obj !== "object") return undefined;
  for (const k of keys) {
    const v = k.split(".").reduce<unknown>((o, part) => (o && typeof o === "object" ? (o as Record<string, unknown>)[part] : undefined), obj);
    if (v !== undefined && v !== null) return v as T;
  }
  return undefined;
}

/** Normalise list responses: `[...]`, `{ data: [...] }`, `{ items: [...] }`, `{ results: [...] }`. */
export function listOf<T = unknown>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  const inner = pick<unknown>(res, "data", "items", "results", "rows");
  if (Array.isArray(inner)) return inner as T[];
  throw new Error("Expected a list response");
}
