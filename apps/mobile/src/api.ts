import * as SecureStore from "expo-secure-store";
import { createClient } from "@supabase/supabase-js";

export const API_URL =
  process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, "") ?? "http://localhost:4000";

export type ApiErrorShape = {
  status: number;
  message: string;
};

export class MobileApiError extends Error implements ApiErrorShape {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "MobileApiError";
    this.status = status;
  }
}

const TOKEN_KEY = "mehflix_access_token";
const REFRESH_TOKEN_KEY = "mehflix_refresh_token";
const EXPIRES_AT_KEY = "mehflix_expires_at";
const USER_KEY = "mehflix_user";

type AuthExpiredListener = () => void;
const authExpiredListeners = new Set<AuthExpiredListener>();
let refreshInFlight: Promise<boolean> | null = null;

export function onAuthExpired(listener: AuthExpiredListener): () => void {
  authExpiredListeners.add(listener);
  return () => authExpiredListeners.delete(listener);
}

function notifyAuthExpired() {
  authExpiredListeners.forEach((listener) => listener());
}

export async function clearStoredSession(notify = true): Promise<void> {
  await Promise.all([
    SecureStore.deleteItemAsync(TOKEN_KEY),
    SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
    SecureStore.deleteItemAsync(EXPIRES_AT_KEY),
    SecureStore.deleteItemAsync(USER_KEY),
  ]);
  if (notify) notifyAuthExpired();
}

export async function refreshAuthSession(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    const refreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
    const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
    if (!refreshToken || !supabaseUrl || !supabaseAnonKey) {
      await clearStoredSession();
      return false;
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });
    const { data, error } = await supabase.auth.refreshSession({ refresh_token: refreshToken });
    if (error || !data.session) {
      await clearStoredSession();
      return false;
    }

    const expiresAt = data.session.expires_at ?? Math.floor(Date.now() / 1000) + data.session.expires_in;
    await Promise.all([
      SecureStore.setItemAsync(TOKEN_KEY, data.session.access_token),
      SecureStore.setItemAsync(REFRESH_TOKEN_KEY, data.session.refresh_token),
      SecureStore.setItemAsync(EXPIRES_AT_KEY, String(expiresAt)),
    ]);
    return true;
  })();
  try {
    return await refreshInFlight;
  } finally {
    refreshInFlight = null;
  }
}

export async function refreshAuthSessionIfNeeded(): Promise<boolean> {
  const [token, expiry] = await Promise.all([
    SecureStore.getItemAsync(TOKEN_KEY),
    SecureStore.getItemAsync(EXPIRES_AT_KEY),
  ]);
  if (!token || !expiry) return true;
  const expiresAt = Number(expiry);
  if (!Number.isFinite(expiresAt) || expiresAt > Math.floor(Date.now() / 1000) + 60) return true;
  return refreshAuthSession();
}

async function getValidAccessToken(): Promise<string | null> {
  const [token, refreshToken, expiry] = await Promise.all([
    SecureStore.getItemAsync(TOKEN_KEY),
    SecureStore.getItemAsync(REFRESH_TOKEN_KEY),
    SecureStore.getItemAsync(EXPIRES_AT_KEY),
  ]);
  if (!token) {
    if (!(await refreshAuthSession()) || !refreshToken) return null;
    return SecureStore.getItemAsync(TOKEN_KEY);
  }
  const expiresAt = expiry ? Number(expiry) : null;
  if (expiresAt !== null && Number.isFinite(expiresAt) && expiresAt <= Math.floor(Date.now() / 1000) + 60) {
    if (!(await refreshAuthSession())) return null;
    return SecureStore.getItemAsync(TOKEN_KEY);
  }
  return token;
}

export async function api<T>(
  path: string,
  options: Omit<RequestInit, "body"> & { auth?: boolean; body?: unknown } = {},
): Promise<T> {
  const { auth = false, headers, body, ...rest } = options;
  let token = auth ? await getValidAccessToken() : null;
  if (auth && !token) {
    notifyAuthExpired();
    throw new MobileApiError(401, "Your session has ended. Sign in again to continue.");
  }

  const send = (accessToken: string | null) =>
    fetch(`${API_URL}${path}`, {
      ...rest,
      headers: {
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...(headers as Record<string, string> | undefined),
      },
      ...(body !== undefined ? { body: typeof body === "string" ? body : JSON.stringify(body) } : {}),
    });

  let response = await send(token);
  if (auth && response.status === 401) {
    if (await refreshAuthSession()) {
      token = await SecureStore.getItemAsync(TOKEN_KEY);
      response = await send(token);
    }
    if (response.status === 401) {
      await clearStoredSession();
    }
  }

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!response.ok) {
    const record = data as { message?: string; error?: string } | null;
    throw new MobileApiError(response.status, record?.message ?? record?.error ?? "The request could not be completed.");
  }
  return data as T;
}

