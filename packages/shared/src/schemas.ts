import { z } from "zod";
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from "./constants";

export const uuidSchema = z.string().uuid();
export const currencySchema = z
  .string()
  .length(3)
  .regex(/^[A-Z]{3}$/, "currency must be a 3-letter ISO code");
export const moneyAmountSchema = z.number().int().nonnegative();

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});
export type Pagination = z.infer<typeof paginationSchema>;

export const emailSchema = z.string().trim().toLowerCase().email().max(254);
export const passwordSchema = z.string().min(8).max(128);
export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9]{8,15}$/, "invalid phone number");
export const fullNameSchema = z.string().trim().min(1).max(120);

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  fullName: fullNameSchema,
  phone: phoneSchema.optional(),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const requestOtpSchema = z.object({ phone: phoneSchema });
export const verifyOtpSchema = z.object({
  phone: phoneSchema,
  token: z.string().regex(/^[0-9]{6}$/, "token must be 6 digits"),
});

export const apiLoginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(100),
});

export const apiRegisterSchema = z.object({
  email: emailSchema,
  password: z.string().min(8).max(100),
  displayName: z.string().trim().min(2).max(120),
  phone: z.string().trim().regex(/^\+?[1-9]\d{6,14}$/).optional(),
  role: z.enum(["customer", "vendor"]),
});

export const idParamSchema = z.object({ id: uuidSchema });
