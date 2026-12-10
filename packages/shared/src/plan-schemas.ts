import { z } from "zod";
import { uuidSchema } from "./schemas";
import { isoDateSchema } from "./vendor-schemas";

/**
 * Managed marketplace contracts. A customer builds a plan (as a guest, kept in a
 * signed cookie), then submits it to the Mehflix team. The same schema validates
 * the cookie on the web and the request on the API.
 */

const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM (24-hour).");
const cityOrTypeCode = z.string().trim().regex(/^[a-z0-9_-]{2,80}$/);

export const planSessionSchema = z.object({
  /** Client-side id so items can point at a session before it exists. */
  key: z.string().trim().regex(/^[a-zA-Z0-9_-]{1,24}$/),
  name: z.string().trim().min(1).max(80),
  date: isoDateSchema,
  start: timeSchema,
  /** End at or before start means the session runs past midnight. */
  end: timeSchema,
});
export type PlanSession = z.infer<typeof planSessionSchema>;

export const planItemInputSchema = z.object({
  vendorId: uuidSchema,
  packageId: uuidSchema.optional(),
  sessionKey: z.string().trim().max(24).optional(),
  notes: z.string().trim().max(500).optional(),
});
export type PlanItemInput = z.infer<typeof planItemInputSchema>;

export const planDraftSchema = z.object({
  eventType: cityOrTypeCode,
  citySlug: cityOrTypeCode,
  title: z.string().trim().min(2).max(160).optional(),
  guestCount: z.number().int().min(1).max(100_000),
  budgetMinMinor: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional(),
  budgetMaxMinor: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional(),
  notes: z.string().trim().max(2000).optional(),
  sessions: z.array(planSessionSchema).min(1).max(10),
  items: z.array(planItemInputSchema).max(30),
});
export type PlanDraft = z.infer<typeof planDraftSchema>;

/** Submitting needs at least one vendor and a stable key so retries never create two plans. */
export const planSubmitSchema = planDraftSchema
  .extend({
    idempotencyKey: uuidSchema,
    serviceLevel: z.enum(["standard", "managed"]).default("standard"),
    items: z.array(planItemInputSchema).min(1, "Add at least one vendor to your plan.").max(30),
  })
  .superRefine((v, ctx) => {
    const keys = new Set(v.sessions.map((s) => s.key));
    if (keys.size !== v.sessions.length) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["sessions"], message: "Each session needs a unique key." });
    }
    v.items.forEach((item, i) => {
      if (item.sessionKey && !keys.has(item.sessionKey)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["items", i, "sessionKey"], message: "Unknown session." });
      }
    });
    const seen = new Set<string>();
    v.items.forEach((item, i) => {
      const k = `${item.vendorId}:${item.sessionKey ?? ""}`;
      if (seen.has(k)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["items", i], message: "This vendor is already in your plan for that day." });
      seen.add(k);
    });
    if (v.budgetMinMinor !== undefined && v.budgetMaxMinor !== undefined && v.budgetMinMinor > v.budgetMaxMinor) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["budgetMaxMinor"], message: "Maximum budget must be at least the minimum." });
    }
  });
export type PlanSubmit = z.infer<typeof planSubmitSchema>;

export const serviceLevelSchema = z.enum(["standard", "managed"]);
export type ServiceLevel = z.infer<typeof serviceLevelSchema>;
export const planServiceLevelSchema = z.object({ serviceLevel: serviceLevelSchema }).strict();

export const planMessageSchema = z.object({ body: z.string().trim().min(1).max(4000) });

export const proposalCounterSchema = z.object({
  amountMinor: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  message: z.string().trim().max(2000).optional(),
});

export const planPaySchema = z.object({ idempotencyKey: uuidSchema });
export const planCancelSchema = z.object({ reason: z.string().trim().max(1000).optional() });
export const platformReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  text: z.string().trim().max(2000).optional(),
});
export const customerBookingReviewSchema = z.object({
  bookingId: uuidSchema,
  rating: z.number().int().min(1).max(5),
  text: z.string().trim().min(1).max(2000).optional(),
});

// --- Team (coordinator) ------------------------------------------------------

export const teamItemUpdateSchema = z
  .object({
    vendorStatus: z.enum(["pending", "confirmed", "declined"]).optional(),
    vendorCostMinor: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional(),
    costNotes: z.string().trim().max(1000).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Nothing to update.");

export const teamAddItemSchema = z.object({
  vendorId: uuidSchema,
  packageId: uuidSchema.optional(),
  eventSessionId: uuidSchema.optional(),
  replacesItemId: uuidSchema.optional(),
  notes: z.string().trim().max(500).optional(),
  vendorCostMinor: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional(),
});

export const teamProposalSchema = z.object({
  lines: z
    .array(z.object({ planItemId: uuidSchema, priceMinor: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER) }))
    .min(1)
    .max(40),
  validUntil: z.string().datetime().optional(),
  message: z.string().trim().max(2000).optional(),
});

export const teamAssignSchema = z.object({ coordinatorId: uuidSchema.optional() });
export const teamEventManagerSchema = z.object({ userId: uuidSchema });
