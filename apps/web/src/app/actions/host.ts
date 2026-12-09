"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { api, ApiError, describeApiError, getAccessToken } from "@/lib/api/client";
import { addHours, isUuid, parseDateRange, pktInstant } from "@/lib/api/host-format";
import { AUTH_MODE } from "@/lib/api/session-constants";

export type HostActionState = { error?: string; info?: string };

function field(form: FormData, name: string) {
  const v = form.get(name);
  return typeof v === "string" ? v.trim() : "";
}

const idOf = (res: unknown) =>
  res && typeof res === "object" ? ((res as { id?: string; data?: { id?: string } }).id ?? (res as { data?: { id?: string } }).data?.id) : undefined;

/** Signed out in optional-auth mode: keep the designed prototype walkable instead of failing. */
async function demoMode() {
  return AUTH_MODE === "optional" && !(await getAccessToken());
}

/* ------------------------------------------------------------------ */
/* Events                                                              */
/* ------------------------------------------------------------------ */

const TYPE_CODES: Record<string, string> = {
  corporate: "corporate_event",
  concert: "concert",
  birthday: "private_party",
  wedding: "wedding",
};

type WizardPlan = {
  type: string;
  name: string;
  city: string;
  dates: string;
  sessions: { name: string; day: string; time: string }[];
  guests: string;
  budgetMin: number;
  budgetMax: number;
  vendorNotes: string;
  access: string;
};

/** Event wizard submit: POST /api/events, then POST /api/events/:id/sessions for each session. */
export async function createEventFromWizard(_prev: HostActionState, form: FormData): Promise<HostActionState> {
  if (await demoMode()) redirect("/host/events/brand-futures-2027");

  let plan: WizardPlan;
  try {
    plan = JSON.parse(String(form.get("plan") ?? "{}")) as WizardPlan;
  } catch {
    return { error: "Something went wrong. Try again." };
  }
  if (!plan.name?.trim() || plan.name.trim().length < 2) return { error: "Give your event a name." };

  const range = parseDateRange(plan.dates ?? "");
  const year = Number(range?.start.slice(0, 4) ?? new Date().getFullYear());
  const guests = Number.parseInt(plan.guests, 10);
  const description = [plan.vendorNotes?.trim(), plan.access?.trim() && `Accessibility: ${plan.access.trim()}`].filter(Boolean).join("\n\n");

  let eventId: string | undefined;
  try {
    const event = await api<unknown>("/api/events", {
      method: "POST",
      auth: "required",
      body: {
        title: plan.name.trim(),
        description: description ? description.slice(0, 2000) : undefined,
        typeCode: TYPE_CODES[plan.type],
        citySlug: plan.city ? plan.city.toLowerCase().replace(/\s+/g, "-") : undefined,
        guestCount: Number.isFinite(guests) && guests > 0 ? guests : undefined,
        // API money is minor units (paisa)
        budgetMin: plan.budgetMin > 0 ? Math.round(plan.budgetMin * 100) : undefined,
        budgetMax: plan.budgetMax > 0 ? Math.round(plan.budgetMax * 100) : undefined,
        startsOn: range?.start,
        endsOn: range?.end,
      },
    });
    eventId = idOf(event);
  } catch (err) {
    return { error: describeApiError(err) };
  }
  if (!eventId) return { error: "The event was created but the API didn’t return its id. Check My events." };

  for (const s of plan.sessions ?? []) {
    if (!s.name?.trim() && !s.time) continue;
    const day = /^\d{4}-\d{2}-\d{2}$/.test(s.day) ? s.day : (parseDateRange(`${s.day} ${year}`)?.start ?? range?.start);
    if (!day) continue;
    const startsAt = pktInstant(day, s.time || "09:00");
    try {
      await api(`/api/events/${eventId}/sessions`, {
        method: "POST",
        auth: "required",
        body: { name: s.name.trim() || undefined, startsAt, endsAt: addHours(startsAt, 2), timezone: "Asia/Karachi" },
      });
    } catch (err) {
      console.warn("[mehflix api] session not saved:", describeApiError(err));
    }
  }

  revalidatePath("/host", "layout");
  redirect(`/host/events/${eventId}`);
}

/** Add-line form: POST /api/events/:id/sessions (activity → name, vendor slot → kind). */
export async function addLine(eventId: string, _prev: HostActionState, form: FormData): Promise<HostActionState> {
  const activity = field(form, "activity");
  if (!activity) return { error: "Add an activity name, for example Doors open." };
  const day = field(form, "day");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return { error: "Choose the day for this line." };
  const startsAt = pktInstant(day, field(form, "time") || "09:00");
  try {
    await api(`/api/events/${eventId}/sessions`, {
      method: "POST",
      auth: "required",
      body: {
        name: activity.slice(0, 160),
        kind: field(form, "slot").slice(0, 80) || undefined,
        startsAt,
        endsAt: addHours(startsAt, 2),
        timezone: "Asia/Karachi",
      },
    });
  } catch (err) {
    return { error: describeApiError(err) };
  }
  revalidatePath(`/host/events/${eventId}`);
  revalidatePath("/host");
  redirect(`/host/events/${eventId}`);
}

export async function completeChecklistItem(eventId: string, itemId: string, _prev: HostActionState, _form: FormData): Promise<HostActionState> {
  try {
    await api(`/api/events/${eventId}/checklist/${itemId}/complete`, { method: "POST", auth: "required" });
  } catch (err) {
    return { error: describeApiError(err) };
  }
  revalidatePath(`/host/events/${eventId}`);
  return { info: "Marked done." };
}

/* ------------------------------------------------------------------ */
/* Quotes                                                              */
/* ------------------------------------------------------------------ */

/** Request form: one POST /api/bookings/quote-requests per session that has a brief. */
export async function requestQuotes(_prev: HostActionState, form: FormData): Promise<HostActionState> {
  const vendorIds = form.getAll("vendorIds").map(String).filter(isUuid);
  const eventName = field(form, "eventName");
  const key = field(form, "idempotencyKey") || randomUUID();
  let needs: { sessionId: string; activity: string; text: string }[] = [];
  try {
    needs = (JSON.parse(String(form.get("needs") ?? "[]")) as typeof needs).filter((n) => isUuid(n.sessionId) && n.text?.trim());
  } catch {
    /* handled below */
  }
  if (!vendorIds.length) return { error: "Choose at least one vendor." };
  if (vendorIds.length > 10) return { error: "Choose up to 10 vendors per request." };
  if (!needs.length) return { error: "Add what you need for at least one session." };
  const short = needs.find((n) => n.text.trim().length < 10);
  if (short) return { error: `Describe what you need for ${short.activity} in a little more detail (at least 10 characters).` };

  try {
    for (const n of needs) {
      await api("/api/bookings/quote-requests", {
        method: "POST",
        auth: "required",
        body: {
          eventSessionId: n.sessionId,
          title: `${eventName ? `${eventName} · ` : ""}${n.activity}`.slice(0, 200),
          message: n.text.trim().slice(0, 2000),
          vendorIds,
          idempotencyKey: `${key}:${n.sessionId}`.slice(0, 128),
        },
      });
    }
  } catch (err) {
    return { error: describeApiError(err) };
  }
  revalidatePath("/host/quotes");
  redirect(`/host/quotes/request/sent?n=${vendorIds.length}&s=${needs.length}&event=${encodeURIComponent(eventName)}`);
}

/** Accept a quote: POST /api/bookings/quotes/:id/accept → booking (status "requested") → checkout. */
export async function acceptQuote(quoteId: string, _prev: HostActionState, _form: FormData): Promise<HostActionState> {
  let bookingId: string | undefined;
  try {
    bookingId = idOf(await api(`/api/bookings/quotes/${quoteId}/accept`, { method: "POST", auth: "required" }));
  } catch (err) {
    return { error: describeApiError(err) };
  }
  revalidatePath("/host/quotes");
  revalidatePath("/host/bookings");
  redirect(bookingId ? `/host/checkout?booking=${bookingId}` : "/host/bookings");
}

/* ------------------------------------------------------------------ */
/* Bookings and payments                                               */
/* ------------------------------------------------------------------ */

/** Checkout form: POST /api/payments/booking/:id/deposit. Success → confirmed; failure → payment-failed screen. */
export async function payDeposit(bookingId: string, form: FormData): Promise<void> {
  let failure: string | undefined;
  try {
    await api(`/api/payments/booking/${bookingId}/deposit`, {
      method: "POST",
      auth: "required",
      body: { idempotencyKey: field(form, "idempotencyKey") || undefined },
    });
  } catch (err) {
    failure =
      err instanceof ApiError && err.status === 422
        ? "The vendor hasn’t accepted this booking yet. You can pay the advance once they do."
        : describeApiError(err);
  }
  if (failure) redirect(`/host/checkout/failed?booking=${bookingId}&reason=${encodeURIComponent(failure)}`);
  revalidatePath("/host/bookings");
  revalidatePath(`/host/bookings/${bookingId}`);
  redirect(`/host/bookings/${bookingId}/confirmed`);
}

/** POST /api/bookings/:id/transition { status: "completed" } — the API currently only lets the vendor do this. */
export async function confirmCompletion(bookingId: string, _prev: HostActionState, _form: FormData): Promise<HostActionState> {
  try {
    await api(`/api/bookings/${bookingId}/transition`, { method: "POST", auth: "required", body: { status: "completed" } });
  } catch (err) {
    if (err instanceof ApiError && err.status === 403) {
      return { error: "Your vendor marks the booking complete on MEHFLIX. You can write a review as soon as they do." };
    }
    if (err instanceof ApiError && err.status === 422) {
      return { error: "This booking can’t be completed yet. The advance has to be paid first." };
    }
    return { error: describeApiError(err) };
  }
  revalidatePath(`/host/bookings/${bookingId}`);
  revalidatePath("/host/bookings");
  redirect(`/host/bookings/${bookingId}/review`);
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

export async function sendMessage(conversationId: string, _prev: HostActionState, form: FormData): Promise<HostActionState> {
  const body = field(form, "body");
  if (!body) return { error: "Write a message first." };
  try {
    await api(`/api/conversations/${conversationId}/messages`, { method: "POST", auth: "required", body: { body: body.slice(0, 4000) } });
  } catch (err) {
    return { error: describeApiError(err) };
  }
  revalidatePath("/host/inbox");
  return { info: "sent" };
}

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
