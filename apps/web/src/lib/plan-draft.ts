/**
 * The guest "My plan": what a visitor collects before signing in. It lives in one httpOnly cookie,
 * HMAC-signed so a visitor can't hand-craft one, and holds only ids and short notes. Vendor names,
 * prices and photos are always re-read from the API. Server-only.
 */
import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { planSessionSchema, planSubmitSchema, type PlanSession, type PlanSubmit } from "@mehflix/shared";
import { z } from "zod";

export const PLAN_COOKIE = "mf_plan";
const MAX_COOKIE_CHARS = 3800; // browsers cap a cookie at ~4 KB
const MAX_AGE = 60 * 60 * 24 * 30;

const guestItemSchema = z.object({
  vendorId: z.string().uuid(),
  slug: z.string().min(1).max(120),
  sessionKey: z.string().max(24).optional(),
  notes: z.string().max(300).optional(),
});

const guestPlanSchema = z.object({
  /** Becomes the submit idempotency key, so a double-submit never creates two plans. */
  id: z.string().uuid(),
  eventType: z.string().max(80).optional(),
  citySlug: z.string().max(80).optional(),
  title: z.string().max(160).optional(),
  guestCount: z.number().int().min(1).max(100_000).optional(),
  budgetMaxMinor: z.number().int().nonnegative().optional(),
  notes: z.string().max(600).optional(),
  sessions: z.array(planSessionSchema).max(10),
  items: z.array(guestItemSchema).max(30),
});

export type GuestPlan = z.infer<typeof guestPlanSchema>;
export type GuestItem = z.infer<typeof guestItemSchema>;

export class PlanFullError extends Error {}

function secret(): string {
  const s = process.env.MEHFLIX_DRAFT_SECRET;
  if (s && s.length >= 16) return s;
  if (process.env.NODE_ENV === "production") throw new Error("MEHFLIX_DRAFT_SECRET is not set");
  return "mehflix-dev-only-plan-secret";
}

const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("base64url");

function decode(raw: string | undefined): GuestPlan | null {
  if (!raw) return null;
  const dot = raw.lastIndexOf(".");
  if (dot <= 0) return null;
  const payload = raw.slice(0, dot);
  const given = Buffer.from(raw.slice(dot + 1));
  const expected = Buffer.from(sign(payload));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const parsed = guestPlanSchema.safeParse(JSON.parse(Buffer.from(payload, "base64url").toString("utf8")));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function emptyPlan(): GuestPlan {
  return { id: randomUUID(), sessions: [], items: [] };
}

/** The visitor's plan, or null when they have none (or it was tampered with). */
export async function readPlan(): Promise<GuestPlan | null> {
  const jar = await cookies();
  return decode(jar.get(PLAN_COOKIE)?.value);
}

export async function writePlan(plan: GuestPlan): Promise<void> {
  const payload = Buffer.from(JSON.stringify(guestPlanSchema.parse(plan)), "utf8").toString("base64url");
  const value = `${payload}.${sign(payload)}`;
  if (value.length > MAX_COOKIE_CHARS) throw new PlanFullError("Your plan is full. Send it to Mehflix, or remove a vendor or shorten your notes.");
  const jar = await cookies();
  jar.set(PLAN_COOKIE, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearPlan(): Promise<void> {
  const jar = await cookies();
  jar.delete(PLAN_COOKIE);
}

/** What's still missing before the plan can go to the team (empty = ready). */
export function missingForSubmit(plan: GuestPlan | null): string[] {
  if (!plan) return ["Add at least one vendor."];
  const missing: string[] = [];
  if (!plan.eventType) missing.push("Choose the type of event.");
  if (!plan.citySlug) missing.push("Choose a city.");
  if (!plan.guestCount) missing.push("Add how many guests you expect.");
  if (plan.sessions.length === 0) missing.push("Add your event date.");
  if (plan.items.length === 0) missing.push("Add at least one vendor.");
  return missing;
}

/** Convert the guest plan to the API's submit body; null when it isn't complete or valid. */
export function toSubmitBody(plan: GuestPlan): PlanSubmit | null {
  const parsed = planSubmitSchema.safeParse({
    idempotencyKey: plan.id,
    eventType: plan.eventType,
    citySlug: plan.citySlug,
    title: plan.title || undefined,
    guestCount: plan.guestCount,
    budgetMaxMinor: plan.budgetMaxMinor,
    notes: plan.notes || undefined,
    sessions: plan.sessions,
    items: plan.items.map((i) => ({ vendorId: i.vendorId, sessionKey: i.sessionKey, notes: i.notes || undefined })),
  });
  return parsed.success ? parsed.data : null;
}

export type { PlanSession };
