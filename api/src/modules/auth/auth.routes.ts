import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../lib/asyncHandler";
import { authenticate } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import { UnauthorizedError } from "../../lib/errors";
import { verifyAccessToken } from "../../lib/jwt";
import * as authService from "./auth.service";

const router = Router();

const roleSchema = z.enum(["customer", "vendor"]).default("customer");

const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[1-9]\d{6,14}$/, "Phone must be E.164, e.g. +923001234567");

const registerSchema = z.object({
  email: z.string().trim().email("Invalid email"),
  password: z.string().min(8, "Password must be at least 8 characters").max(100),
  displayName: z.string().trim().min(2, "Display name is too short").max(120),
  phone: phoneSchema.optional(),
  role: roleSchema,
});

const loginSchema = z.object({
  email: z.string().trim().email("Invalid email"),
  password: z.string().min(1, "Password is required"),
});

const otpRequestSchema = z.object({ phone: phoneSchema });

const otpVerifySchema = z.object({
  phone: phoneSchema,
  token: z.string().trim().regex(/^\d{4,8}$/, "Invalid OTP code"),
});

const syncSchema = z.object({
  displayName: z.string().trim().min(2).max(120).optional(),
  role: roleSchema,
});

function bearerToken(header: string | undefined): string {
  if (!header || !header.startsWith("Bearer ")) {
    throw new UnauthorizedError("Missing bearer token.");
  }
  return header.slice(7);
}

router.post(
  "/register",
  validateBody(registerSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof registerSchema>;
    res.status(201).json(await authService.register(body));
  }),
);

router.post(
  "/login",
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof loginSchema>;
    res.json(await authService.login(body.email, body.password));
  }),
);

router.post(
  "/otp/request",
  validateBody(otpRequestSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof otpRequestSchema>;
    res.json(await authService.requestPhoneOtp(body.phone));
  }),
);

router.post(
  "/otp/verify",
  validateBody(otpVerifySchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof otpVerifySchema>;
    res.json(await authService.verifyPhoneOtp(body.phone, body.token));
  }),
);

router.post(
  "/sync",
  validateBody(syncSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof syncSchema>;
    const claims = await verifyAccessToken(bearerToken(req.headers.authorization));
    if (!claims.email) {
      throw new UnauthorizedError("Token is missing an email claim.");
    }
    res.json(
      await authService.syncProvisioned({
        authUserId: claims.sub,
        email: claims.email,
        phone: claims.phone ? claims.phone : null,
        displayName: body.displayName,
        role: body.role,
      }),
    );
  }),
);

router.get(
  "/me",
  authenticate,
  asyncHandler(async (req, res) => {
    if (!req.auth) {
      throw new UnauthorizedError();
    }
    res.json(await authService.getCurrentUser(req.auth.userId));
  }),
);

export default router;
