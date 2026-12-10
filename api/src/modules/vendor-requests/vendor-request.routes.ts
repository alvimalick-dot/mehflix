import { Router } from "express";
import { asyncHandler } from "../../lib/asyncHandler";
import { authenticate, requireRole } from "../../middleware/auth";
import { validateBody, validateParams, validateQuery } from "../../middleware/validate";
import {
  vendorRequestIdSchema,
  vendorRequestQuerySchema,
  vendorRequestResponseSchema,
} from "@mehflix/shared";
import * as service from "./vendor-request.service";
import * as payouts from "../payouts/payout.service";
import { z } from "zod";

const router = Router();
router.use(authenticate, requireRole("vendor"));

router.get("/requests", validateQuery(vendorRequestQuerySchema), asyncHandler(async (req, res) => {
  res.json(await service.listRequests(req.auth!.userId, req.query.status as "pending" | "confirmed" | "declined" | "all"));
}));

router.get("/requests/:itemId", validateParams(vendorRequestIdSchema), asyncHandler(async (req, res) => {
  res.json(await service.getRequest(req.auth!.userId, req.params.itemId));
}));

router.post(
  "/requests/:itemId/respond",
  validateParams(vendorRequestIdSchema),
  validateBody(vendorRequestResponseSchema),
  asyncHandler(async (req, res) => {
    res.json(await service.respondToRequest(req.auth!.userId, req.params.itemId, req.body));
  }),
);

router.get("/bookings", asyncHandler(async (req, res) => {
  res.json(await service.listBookings(req.auth!.userId));
}));

// Bank account for payouts, and the payouts themselves.
router.get("/payout-account", asyncHandler(async (req, res) => {
  res.json(await payouts.getPayoutAccount(req.auth!.userId));
}));

const ibanSchema = z
  .string()
  .transform((v) => v.replace(/\s+/g, "").toUpperCase())
  .pipe(z.string().regex(/^PK\d{2}[A-Z]{4}\d{16}$/, "Enter a Pakistani IBAN, like PK36SCBL0000001123456702."));

router.put(
  "/payout-account",
  validateBody(z.object({
    bankName: z.string().trim().min(2).max(80),
    accountTitle: z.string().trim().min(2).max(120),
    iban: ibanSchema,
  }).strict()),
  asyncHandler(async (req, res) => {
    res.json(await payouts.setPayoutAccount(req.auth!.userId, req.body));
  }),
);

router.get("/payouts", asyncHandler(async (req, res) => {
  res.json(await payouts.listMyPayouts(req.auth!.userId));
}));

router.post(
  "/bookings/:bookingId/balance-received",
  validateParams(z.object({ bookingId: z.string().uuid() })),
  asyncHandler(async (req, res) => {
    res.json(await payouts.markBalanceReceived(req.auth!.userId, req.params.bookingId));
  }),
);

export default router;
