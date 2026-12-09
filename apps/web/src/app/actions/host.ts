"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { api, ApiError, describeApiError } from "@/lib/api/client";

export type HostActionState = { error?: string; info?: string };

function field(form: FormData, name: string) {
  const v = form.get(name);
  return typeof v === "string" ? v.trim() : "";
}

/** POST /api/reviews { bookingId, rating, text }. */
export async function submitReview(bookingId: string, _prev: HostActionState, form: FormData): Promise<HostActionState> {
  const rating = Math.max(1, Math.min(5, Number.parseInt(field(form, "rating"), 10) || 0));
  const text = field(form, "text");
  if (!text) return { error: "Write a sentence about how it went." };
  try {
    await api("/api/reviews", { method: "POST", auth: "required", body: { bookingId, rating, text: text.slice(0, 2000) } });
  } catch (err) {
    if (err instanceof ApiError && err.status === 422) return { error: "You can review this booking once the vendor marks it complete." };
    if (err instanceof ApiError && err.status === 409) return { error: "You’ve already reviewed this booking." };
    return { error: describeApiError(err) };
  }
  revalidatePath(`/host/bookings/${bookingId}`);
  return { info: "published" };
}

/* ------------------------------------------------------------------ */
/* Inbox and notifications                                             */
/* ------------------------------------------------------------------ */

export async function markNotificationRead(id: string, _prev: HostActionState, _form: FormData): Promise<HostActionState> {
  try {
    await api(`/api/notifications/${id}/read`, { method: "POST", auth: "required" });
  } catch (err) {
    return { error: describeApiError(err) };
  }
  revalidatePath("/host/notifications");
  return {};
}

export async function markAllNotificationsRead(_prev: HostActionState, _form: FormData): Promise<HostActionState> {
  try {
    await api("/api/notifications/read-all", { method: "POST", auth: "required" });
  } catch (err) {
    return { error: describeApiError(err) };
  }
  revalidatePath("/host/notifications");
  return { info: "All caught up." };
}
