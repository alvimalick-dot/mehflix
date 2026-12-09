import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../lib/asyncHandler";
import { authenticate } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import * as svc from "./subscription.service";

const router = Router();

// Public catalogue of active plans.
router.get("/plans", asyncHandler(async (_req, res) => {
  res.json(await svc.listPlans());
}));

router.use(authenticate);

router.get("/me", asyncHandler(async (req, res) => {
  res.json(await svc.getMySubscription(req.auth!.userId));
}));

router.post("/subscribe", validateBody(z.object({
  planCode: z.string().trim().min(1).max(64),
  months: z.number().int().min(1).max(12).optional(),
})), asyncHandler(async (req, res) => {
  res.status(201).json(await svc.subscribeVendor(req.auth!.userId, req.body));
}));

router.post("/cancel", asyncHandler(async (req, res) => {
  res.json(await svc.cancelMySubscription(req.auth!.userId));
}));

export default router;
