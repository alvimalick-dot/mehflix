/**
 * Load data from the API. `loadOrError` never invents data: on failure the page gets a readable
 * message to show in `<LoadError>` (`error.isAuth` tells the page the session was not accepted).
 */
import { redirect, unstable_rethrow } from "next/navigation";
import { ApiError, describeApiError } from "./client";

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
    // Let Next.js control-flow errors (redirect, notFound, dynamic rendering bail-out) through untouched.
    unstable_rethrow(err);
    if (err instanceof ApiError) {
      if (err.status === 401 && opts.signInNext) redirect(`/sign-in?next=${encodeURIComponent(opts.signInNext)}`);
      if (!err.isNetwork) console.warn(`[mehflix api] ${err.status}: ${err.message}`);
      const message =
        err.status === 401 ? "Your session has ended. Sign in again to continue." : err.status === 403 ? "Your account doesn’t have access to this page." : describeApiError(err);
      return { ok: false, error: err, message };
    }
    console.error("[mehflix api] could not read API response:", err);
    const error = err instanceof Error ? err : new Error(String(err));
    return { ok: false, error, message: "We couldn’t read the response from Mehflix. Try again in a moment." };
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
