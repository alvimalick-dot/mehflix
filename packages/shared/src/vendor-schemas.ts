import { z } from "zod";
import { paginationSchema, phoneSchema, uuidSchema } from "./schemas";
import { verificationStatusSchema, vendorDocKindSchema } from "./enums";

const slugSchema = z.string().trim().min(1).max(80).regex(/^[a-z0-9-]+$/);
const vendorFieldsSchema = z.record(z.string().min(1).max(64), z.unknown()).default({});

export const vendorDraftSchema = z
  .object({
    categorySlug: slugSchema,
    subtypeSlug: slugSchema.optional(),
    citySlug: slugSchema,
    businessName: z.string().trim().min(2).max(160),
    description: z.string().trim().max(4000).optional(),
    addressLine: z.string().trim().max(300).optional(),
    phone: phoneSchema.optional(),
    fields: vendorFieldsSchema,
  })
  .strict();
export type VendorDraftInput = z.infer<typeof vendorDraftSchema>;

export const vendorProfilePatchSchema = z
  .object({
    categorySlug: slugSchema.optional(),
    subtypeSlug: slugSchema.nullable().optional(),
    citySlug: slugSchema.optional(),
    businessName: z.string().trim().min(2).max(160).optional(),
    description: z.string().trim().max(4000).nullable().optional(),
    addressLine: z.string().trim().max(300).nullable().optional(),
    phone: phoneSchema.nullable().optional(),
    fields: vendorFieldsSchema.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update.");
export type VendorProfilePatch = z.infer<typeof vendorProfilePatchSchema>;

export const publicVendorQuerySchema = paginationSchema
  .extend({
    category: slugSchema.optional(),
    subtype: slugSchema.optional(),
    city: slugSchema.optional(),
    q: z.string().trim().max(100).optional(),
    minRating: z.coerce.number().min(0).max(5).optional(),
    guests: z.coerce.number().int().min(1).max(100_000).optional(),
    budgetMinMinor: z.coerce.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional(),
    budgetMaxMinor: z.coerce.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional(),
    sort: z.enum(["recommended", "rating", "newest"]).default("recommended"),
  })
  .refine(
    (value) =>
      value.budgetMinMinor === undefined ||
      value.budgetMaxMinor === undefined ||
      value.budgetMinMinor <= value.budgetMaxMinor,
    { path: ["budgetMaxMinor"], message: "Maximum budget must be at least the minimum budget." },
  );
export type PublicVendorQuery = z.infer<typeof publicVendorQuerySchema>;

export const documentUploadIntentSchema = z
  .object({
    kind: vendorDocKindSchema,
    mime: z.enum(["application/pdf", "image/jpeg", "image/png", "image/webp"]),
    sizeBytes: z.number().int().positive().max(10 * 1024 * 1024),
  })
  .strict();
export type DocumentUploadIntent = z.infer<typeof documentUploadIntentSchema>;

export const vendorReviewSchema = z
  .object({
    action: z.enum(["start_review", "approve", "reject", "needs_more_info"]),
    reasonCode: z.string().trim().min(1).max(80).optional(),
    reasonText: z.string().trim().min(1).max(1000).optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.action === "reject" && !value.reasonCode) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reasonCode"],
        message: "A canned rejection reason is required.",
      });
    }
    if (value.action === "needs_more_info" && !value.reasonText) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reasonText"],
        message: "Explain what additional information is required.",
      });
    }
  });
export type VendorReviewInput = z.infer<typeof vendorReviewSchema>;

export const vendorQueueQuerySchema = paginationSchema.extend({
  status: verificationStatusSchema.optional(),
  q: z.string().trim().max(100).optional(),
});

export const vendorIdParamsSchema = z.object({ vendorId: uuidSchema });
export const vendorSlugParamsSchema = z.object({ slug: slugSchema });

export const vendorSuspensionSchema = z
  .object({
    suspended: z.boolean(),
    reason: z.string().trim().min(1).max(1000).optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.suspended && !value.reason) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reason"],
        message: "A reason is required when suspending a vendor.",
      });
    }
  });
