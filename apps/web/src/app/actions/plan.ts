"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { api, ApiError, describeApiError } from "@/lib/api/client";
import { getEventTypes } from "@/lib/api/marketplace";
import { getVerifiedSessionUser } from "@/lib/api/session";
import { emptyPlan, missingForSubmit, PlanFullError, readPlan, toSubmitBody, writePlan, clearPlan, type GuestPlan } from "@/lib/plan-draft";

export type FormState = { ok?: boolean; error?: string; info?: string };

const text = (form: FormData, name: string) => {
  const v = form.get(name);
  return typeof v === "string" ? v.trim() : "";
};
const all = (form: FormData, name: string) => form.getAll(name).map((v) => (typeof v === "string" ? v.trim() : ""));

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z0-9_-]{2,80}$/;

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function todayPkt(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());
}

async function save(plan: GuestPlan): Promise<FormState | null> {
  try {
    await writePlan(plan);
    return null;
  } catch (err) {
    if (err instanceof PlanFullError) return { error: err.message };
    throw err;
  }
}

/** Sessions for an event type on a date, from the type's usual schedule (e.g. Mehndi · Baraat · Walima). */
async function defaultSessions(eventType: string, date: string): Promise<GuestPlan["sessions"]> {
  const types = await getEventTypes().catch(() => []);
  const defs = types.find((t) => t.code === eventType)?.defaultSessions ?? [];
  const list = defs.length ? defs : [{ name: "Event", start: "18:00", end: "23:00" }];
  // One function per day, starting on the chosen date (Mehndi → Barat → Walima).
  return list.slice(0, 10).map((s, i) => ({ key: `s${i + 1}`, name: s.name.slice(0, 80), date: addDays(date, i), start: s.start, end: s.end }));
}

/* ------------------------------------------------------------------ */
/* Guest plan (no sign-in needed)                                      */
/* ------------------------------------------------------------------ */

/** Landing search: event type + city + date start a plan, then the visitor picks vendors. */
export async function startPlan(form: FormData): Promise<never> {
  const eventType = text(form, "eventType");
  const citySlug = text(form, "city");
  const date = text(form, "date");
  const plan = (await readPlan()) ?? emptyPlan();
  if (SLUG.test(eventType)) plan.eventType = eventType;
  if (SLUG.test(citySlug)) plan.citySlug = citySlug;
  if (DATE.test(date) && date >= todayPkt() && plan.eventType) {
    plan.sessions = await defaultSessions(plan.eventType, date);
    plan.items = plan.items.map((i) => ({ ...i, sessionKey: undefined }));
  }
  await save(plan);
  redirect("/plan?started=1");
}

export async function addToPlan(_prev: FormState, form: FormData): Promise<FormState> {
  const vendorId = text(form, "vendorId");
  const slug = text(form, "slug");
  const sessionKey = text(form, "sessionKey") || undefined;
  const notes = text(form, "notes").slice(0, 300) || undefined;
  if (!UUID.test(vendorId) || !slug) return { error: "This vendor can’t be added right now." };

  // The vendor must exist publicly, and the id must belong to that slug.
  try {
    const v = await api<{ id?: string }>(`/api/vendors/${encodeURIComponent(slug)}`, { auth: "none" });
    if (v.id !== vendorId) return { error: "This vendor can’t be added right now." };
  } catch (err) {
    return { error: describeApiError(err) };
  }

  const plan = (await readPlan()) ?? emptyPlan();
  const key = sessionKey && plan.sessions.some((s) => s.key === sessionKey) ? sessionKey : undefined;
  const existing = plan.items.find((i) => i.vendorId === vendorId && i.sessionKey === key);
  if (existing) existing.notes = notes;
  else {
    if (plan.items.length >= 30) return { error: "Your plan already has 30 vendors. Send it, or remove one first." };
    plan.items.push({ vendorId, slug, sessionKey: key, notes });
  }
  const failed = await save(plan);
  if (failed) return failed;
  revalidatePath("/plan");
  return { ok: true, info: existing ? "Your note was updated." : "Added to your plan." };
}

export async function removeFromPlan(form: FormData): Promise<void> {
  const vendorId = text(form, "vendorId");
  const sessionKey = text(form, "sessionKey") || undefined;
  const plan = await readPlan();
  if (!plan) return;
  plan.items = plan.items.filter((i) => !(i.vendorId === vendorId && i.sessionKey === sessionKey));
  await save(plan);
  revalidatePath("/plan");
}

/** Event details on /plan: type, city, guests, budget, sessions (days and times), notes. */
export async function saveEventDetails(_prev: FormState, form: FormData): Promise<FormState> {
  const plan = (await readPlan()) ?? emptyPlan();
  const eventType = text(form, "eventType");
  const citySlug = text(form, "city");
  const guests = Number(text(form, "guestCount"));
  const budget = Number(text(form, "budgetMax").replace(/[^\d]/g, ""));

  if (!SLUG.test(eventType)) return { error: "Choose the type of event." };
  if (!SLUG.test(citySlug)) return { error: "Choose a city." };
  if (!Number.isInteger(guests) || guests < 1 || guests > 100_000) return { error: "Enter how many guests you expect (1 or more)." };

  const names = all(form, "sessionName");
  const dates = all(form, "sessionDate");
  const starts = all(form, "sessionStart");
  const ends = all(form, "sessionEnd");
  const keys = all(form, "sessionKey");
  const today = todayPkt();
  const sessions: GuestPlan["sessions"] = [];
  for (let i = 0; i < names.length && sessions.length < 10; i++) {
    if (!names[i] && !dates[i]) continue; // blank row
    if (!names[i]) return { error: `Give day ${i + 1} a name, e.g. “Mehndi” or “Main event”.` };
    if (!DATE.test(dates[i] ?? "")) return { error: `Choose a date for “${names[i]}”.` };
    if (dates[i]! < today) return { error: `“${names[i]}” is in the past. Choose a future date.` };
    if (!TIME.test(starts[i] ?? "") || !TIME.test(ends[i] ?? "")) return { error: `Add start and end times for “${names[i]}”.` };
    const key = /^s\d{1,3}$/.test(keys[i] ?? "") && !sessions.some((s) => s.key === keys[i]) ? keys[i]! : `s${Date.now().toString(36).slice(-4)}${i}`;
    sessions.push({ key, name: names[i]!.slice(0, 80), date: dates[i]!, start: starts[i]!, end: ends[i]! });
  }
  if (sessions.length === 0) return { error: "Add at least one day for your event." };

  const typeChanged = plan.eventType !== eventType;
  plan.eventType = eventType;
  plan.citySlug = citySlug;
  plan.guestCount = guests;
  plan.budgetMaxMinor = Number.isFinite(budget) && budget > 0 ? budget * 100 : undefined;
  plan.title = text(form, "title").slice(0, 160) || undefined;
  plan.notes = text(form, "notes").slice(0, 600) || undefined;
  plan.sessions = sessions;
  const valid = new Set(sessions.map((s) => s.key));
  plan.items = plan.items.map((i) => (i.sessionKey && !valid.has(i.sessionKey) ? { ...i, sessionKey: undefined } : i));

  const failed = await save(plan);
  if (failed) return failed;
  revalidatePath("/plan");
  return { ok: true, info: typeChanged ? "Saved. We’ve suggested vendors for this kind of event below." : "Event details saved." };
}

/* ------------------------------------------------------------------ */
/* Send the plan to Mehflix (signed in)                                */
/* ------------------------------------------------------------------ */

export async function sendPlan(_prev: FormState, _form: FormData): Promise<FormState> {
  const user = await getVerifiedSessionUser();
  if (!user) redirect(`/sign-in?next=${encodeURIComponent("/host/plans/submit")}`);
  if (!user.roles.includes("customer")) {
    return { error: "This account is set up for supplying events. Sign in with a personal account to send a plan." };
  }
  const plan = await readPlan();
  const missing = missingForSubmit(plan);
  if (missing.length) return { error: missing.join(" ") };
  const body = toSubmitBody(plan!);
  if (!body) return { error: "Something in your plan needs another look. Open My plan and check the dates and times." };

  let created: { id: string };
  try {
    created = await api<{ id: string }>("/api/plans", { method: "POST", auth: "required", body });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) redirect(`/sign-in?next=${encodeURIComponent("/host/plans/submit")}`);
    return { error: describeApiError(err) };
  }
  // Only forget the guest plan once the team has it.
  await clearPlan();
  redirect(`/host/plans/${created.id}?sent=1`);
}

/* ------------------------------------------------------------------ */
/* After sending: talk to the team, negotiate, pay, cancel, review      */
/* ------------------------------------------------------------------ */

function planPath(planId: string) {
  if (!UUID.test(planId)) throw new Error("Bad plan id");
  return `/api/plans/${planId}`;
}

async function call(path: string, body: unknown, done: string): Promise<FormState> {
  try {
    await api(path, { method: "POST", auth: "required", body });
  } catch (err) {
    return { error: describeApiError(err) };
  }
  return { ok: true, info: done };
}

export async function sendPlanMessage(_prev: FormState, form: FormData): Promise<FormState> {
  const planId = text(form, "planId");
  const body = text(form, "body");
  if (!body) return { error: "Write a message first." };
  const res = await call(`${planPath(planId)}/messages`, { body: body.slice(0, 4000) }, "Sent to the Mehflix team.");
  revalidatePath(`/host/plans/${planId}`);
  return res;
}

export async function counterProposal(_prev: FormState, form: FormData): Promise<FormState> {
  const planId = text(form, "planId");
  const proposalId = text(form, "proposalId");
  const amount = Number(text(form, "amount").replace(/[^\d]/g, ""));
  const total = Number(text(form, "totalMinor"));
  if (!UUID.test(proposalId)) return { error: "This proposal can’t be answered." };
  if (!Number.isInteger(amount) || amount <= 0) return { error: "Enter the total you’d like to pay, in rupees." };
  if (Number.isFinite(total) && amount * 100 >= total) return { error: "Your offer should be lower than the proposed total." };
  const res = await call(
    `${planPath(planId)}/proposals/${proposalId}/counter`,
    { amountMinor: amount * 100, message: text(form, "message").slice(0, 2000) || undefined },
    "Your offer was sent. The team will reply here.",
  );
  revalidatePath(`/host/plans/${planId}`);
  return res;
}

export async function acceptProposal(_prev: FormState, form: FormData): Promise<FormState> {
  const planId = text(form, "planId");
  const proposalId = text(form, "proposalId");
  if (!UUID.test(proposalId)) return { error: "This proposal can’t be accepted." };
  const res = await call(`${planPath(planId)}/proposals/${proposalId}/accept`, {}, "Accepted.");
  if (res.error) return res;
  revalidatePath(`/host/plans/${planId}`);
  redirect(`/host/plans/${planId}/pay`);
}

export async function payBookingAmount(_prev: FormState, form: FormData): Promise<FormState> {
  const planId = text(form, "planId");
  const idempotencyKey = text(form, "idempotencyKey");
  if (!UUID.test(idempotencyKey)) return { error: "Reload the page and try again." };
  if (form.get("agree") !== "on") return { error: "Please confirm you’ve read the cancellation rules." };
  const res = await call(`${planPath(planId)}/pay`, { idempotencyKey }, "Paid.");
  if (res.error) return res;
  revalidatePath(`/host/plans/${planId}`);
  redirect(`/host/plans/${planId}?paid=1`);
}

export async function cancelPlan(_prev: FormState, form: FormData): Promise<FormState> {
  const planId = text(form, "planId");
  if (form.get("confirm") !== "on") return { error: "Tick the box to confirm you want to cancel." };
  const res = await call(`${planPath(planId)}/cancel`, { reason: text(form, "reason").slice(0, 1000) || undefined }, "Your plan was cancelled.");
  if (res.error) return res;
  revalidatePath(`/host/plans/${planId}`);
  redirect(`/host/plans/${planId}`);
}

export async function reviewMehflix(_prev: FormState, form: FormData): Promise<FormState> {
  const planId = text(form, "planId");
  const rating = Number(text(form, "rating"));
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: "Choose a rating from 1 to 5 stars." };
  const res = await call(`${planPath(planId)}/review`, { rating, text: text(form, "text").slice(0, 2000) || undefined }, "Thank you for your review.");
  revalidatePath(`/host/plans/${planId}`);
  return res;
}
