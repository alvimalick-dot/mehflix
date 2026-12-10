import * as SecureStore from "expo-secure-store";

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

export async function api<T>(
  path: string,
  options: Omit<RequestInit, "body"> & { auth?: boolean; body?: unknown } = {},
): Promise<T> {
  const { auth = false, headers, body, ...rest } = options;
  const token = auth ? await SecureStore.getItemAsync("mehflix_access_token") : null;
  const response = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers: {
      Accept: "application/json",
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(headers as Record<string, string> | undefined),
    },
    ...(body !== undefined ? { body: typeof body === "string" ? body : JSON.stringify(body) } : {}),
  });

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

