/**
 * Load data from the API, falling back to demo data so screens never break
 * while the backend is offline or an endpoint is still changing.
 */
import { ApiError, getAccessToken } from "./client";
import { AUTH_MODE } from "./session-constants";

export type Source = "api" | "demo";

export type Loaded<T> = {
  data: T;
  source: Source;
  /** Why demo data is showing (shown in the DataSourceBadge). */
  reason?: string;
};

type Options = {
  /** Endpoint needs a signed-in user. Signed out → demo data (optional mode) or the caller's sign-in redirect. */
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
      if (err.isAuth && AUTH_MODE === "required") throw err; // let the page redirect / show an auth error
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
