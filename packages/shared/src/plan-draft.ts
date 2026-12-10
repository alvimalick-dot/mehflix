import { z } from "zod";
import { uuidSchema } from "./schemas";
import { planSessionSchema, planSubmitSchema, type PlanSession, type PlanSubmit } from "./plan-schemas";

const guestItemSchema = z.object({
  vendorId: uuidSchema,
  slug: z.string().min(1).max(120),
  vendorName: z.string().max(160).optional(),
  categorySlug: z.string().max(80).optional(),
  priceDisplay: z.object({
    mode: z.enum(["starting_from", "range", "on_request", "fixed"]),
    from: z.string().nullable(),
    to: z.string().nullable(),
    unit: z.string().nullable(),
  }).optional(),
  packageId: uuidSchema.optional(),
  sessionKey: z.string().max(24).optional(),
  notes: z.string().max(300).optional(),
});

export const guestPlanDraftSchema = z
  .object({
    id: uuidSchema,
    eventType: z.string().max(80).optional(),
    citySlug: z.string().max(80).optional(),
    title: z.string().max(160).optional(),
    guestCount: z.number().int().min(1).max(100_000).optional(),
    budgetMaxMinor: z.number().int().nonnegative().optional(),
    notes: z.string().max(600).optional(),
    sessions: z.array(planSessionSchema).max(10),
    items: z.array(guestItemSchema).max(30),
  })
  .superRefine((plan, context) => {
    const keys = new Set(plan.sessions.map((session) => session.key));
    plan.items.forEach((item, index) => {
      if (item.sessionKey && !keys.has(item.sessionKey)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["items", index, "sessionKey"],
          message: "Unknown session.",
        });
      }
    });
    const seen = new Set<string>();
    plan.items.forEach((item, index) => {
      const key = `${item.vendorId}:${item.sessionKey ?? ""}`;
      if (seen.has(key)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["items", index],
          message: "This vendor is already in your plan for that day.",
        });
      }
      seen.add(key);
    });
  });

export type GuestPlanDraft = z.infer<typeof guestPlanDraftSchema>;
export type GuestPlanItem = GuestPlanDraft["items"][number];

/** What's still missing before the plan can go to the team (empty = ready). */
export function missingForSubmit(plan: GuestPlanDraft | null): string[] {
  if (!plan) return ["Add at least one vendor."];
  const missing: string[] = [];
  if (!plan.eventType) missing.push("Choose the type of event.");
  if (!plan.citySlug) missing.push("Choose a city.");
  if (!plan.guestCount) missing.push("Add how many guests you expect.");
  if (plan.sessions.length === 0) missing.push("Add your event date.");
  if (plan.items.length === 0) missing.push("Add at least one vendor.");
  return missing;
}

/** Convert a guest plan to the API's submit body; null when it isn't complete or valid. */
export function toSubmitBody(plan: GuestPlanDraft): PlanSubmit | null {
  const parsed = planSubmitSchema.safeParse({
    idempotencyKey: plan.id,
    eventType: plan.eventType,
    citySlug: plan.citySlug,
    title: plan.title || undefined,
    guestCount: plan.guestCount,
    budgetMaxMinor: plan.budgetMaxMinor,
    notes: plan.notes || undefined,
    sessions: plan.sessions,
    items: plan.items.map((item) => ({
      vendorId: item.vendorId,
      packageId: item.packageId,
      sessionKey: item.sessionKey,
      notes: item.notes || undefined,
    })),
  });
  return parsed.success ? parsed.data : null;
}

export type { PlanSession, PlanSubmit };
