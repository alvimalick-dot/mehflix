import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../lib/asyncHandler";
import { authenticate, requireRole } from "../../middleware/auth";
import { validateBody, validateParams } from "../../middleware/validate";
import { uuidSchema } from "@mehflix/shared";
import * as svc from "./payments.service";

const router = Router();
router.use(authenticate);

const bookingIdParam = z.object({ bookingId: uuidSchema });
const paymentIdParam = z.object({ paymentId: uuidSchema });

router.get("/booking/:bookingId", validateParams(bookingIdParam), asyncHandler(async (req, res) => {
  res.json(await svc.listBookingPayments(req.auth!.userId, req.params.bookingId));
}));

router.post("/booking/:bookingId/deposit", validateParams(bookingIdParam), validateBody(z.object({ idempotencyKey: z.string().max(128).optional() })), asyncHandler(async (req, res) => {
  res.status(201).json(await svc.payDeposit(req.auth!.userId, req.params.bookingId, req.body));
}));

router.post("/:paymentId/refund", requireRole("reviewer", "super_admin"), validateParams(paymentIdParam), validateBody(z.object({
  amount: z.number().int().positive(),
  reason: z.string().trim().max(1000).optional(),
  idempotencyKey: z.string().max(128).optional(),
})), asyncHandler(async (req, res) => {
  res.status(201).json(await svc.refundPayment(req.auth!.userId, req.params.paymentId, req.body));
}));

export default router;
