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

export default router;
