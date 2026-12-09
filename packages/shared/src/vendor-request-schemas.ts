import { z } from "zod";
import { uuidSchema } from "./schemas";

export const vendorRequestStatusSchema = z.enum(["pending", "confirmed", "declined", "all"]);

export const vendorRequestQuerySchema = z.object({
  status: vendorRequestStatusSchema.default("all"),
});

export const vendorRequestResponseSchema = z
  .object({
    available: z.boolean(),
    priceMinor: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional(),
    note: z.string().trim().max(1000).optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if (!value.available && value.priceMinor !== undefined) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["priceMinor"], message: "Only provide a price when you are available." });
    }
  });

export const vendorRequestIdSchema = z.object({ itemId: uuidSchema });
export type VendorRequestResponse = z.infer<typeof vendorRequestResponseSchema>;
