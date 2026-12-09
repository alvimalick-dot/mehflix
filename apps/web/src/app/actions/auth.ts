"use server";

import { redirect } from "next/navigation";
import { api, ApiError, describeApiError } from "@/lib/api/client";
import { clearSession, setSession, type AuthResult } from "@/lib/api/session";
import { homeFor, safeNext } from "@/lib/api/session-constants";

export type AuthState = { error?: string; info?: string; otpSent?: boolean };

/** Pakistani mobile numbers as typed ("300 1234567", "0300…", "+92…") → E.164 "+923001234567". */
function toE164(raw: string): string {
  const digits = raw.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) return digits;
  if (digits.startsWith("92")) return `+${digits}`;
  if (digits.startsWith("0")) return `+92${digits.slice(1)}`;
  return `+92${digits}`;
}

function field(form: FormData, name: string) {
  const v = form.get(name);
  return typeof v === "string" ? v.trim() : "";
}

async function finish(result: AuthResult, form: FormData): Promise<never> {
  await setSession(result);
  const role = field(form, "role");
  // A new "Supplying events" user goes to vendor onboarding first.
  const fallback = role === "vendor" && !result.user.roles.includes("vendor") ? "/partner/onboarding" : homeFor(result.user.roles);
  redirect(safeNext(field(form, "next")) ?? fallback);
}

export async function signInWithPassword(_prev: AuthState, form: FormData): Promise<AuthState> {
  let result: AuthResult;
  try {
    result = await api<AuthResult>("/api/auth/login", {
      method: "POST",
      auth: "none",
      body: { email: field(form, "email"), password: String(form.get("password") ?? "") },
    });
  } catch (err) {
    return { error: err instanceof ApiError && err.status === 401 ? "Email or password is incorrect." : describeApiError(err) };
  }
  return finish(result, form);
}

export async function register(_prev: AuthState, form: FormData): Promise<AuthState> {
  let result: AuthResult;
  try {
    const phone = field(form, "phone");
    result = await api<AuthResult>("/api/auth/register", {
      method: "POST",
      auth: "none",
      body: {
        email: field(form, "email"),
        password: String(form.get("password") ?? ""),
        displayName: field(form, "displayName"),
        phone: phone ? toE164(phone) : undefined,
        role: field(form, "role") === "vendor" ? "vendor" : "customer",
      },
    });
  } catch (err) {
    return { error: describeApiError(err) };
  }
  return finish(result, form);
}

export async function requestOtp(_prev: AuthState, form: FormData): Promise<AuthState> {
  const phone = toE164(field(form, "phone"));
  try {
    await api("/api/auth/otp/request", { method: "POST", auth: "none", body: { phone } });
  } catch (err) {
    return { error: describeApiError(err) };
  }
  return { otpSent: true, info: `Code sent to ${phone}.` };
}

export async function verifyOtp(_prev: AuthState, form: FormData): Promise<AuthState> {
  let result: AuthResult;
  try {
    result = await api<AuthResult>("/api/auth/otp/verify", {
      method: "POST",
      auth: "none",
      body: { phone: toE164(field(form, "phone")), token: field(form, "code") },
    });
  } catch (err) {
    return {
      otpSent: true,
      error: err instanceof ApiError && err.status === 401 ? "That code didn’t work. Check it and try again." : describeApiError(err),
    };
  }
  return finish(result, form);
}

export async function signOut(): Promise<never> {
  await clearSession();
  redirect("/sign-in");
}
