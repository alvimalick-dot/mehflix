import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../lib/asyncHandler";
import { authenticate } from "../../middleware/auth";
import { validateBody, validateQuery } from "../../middleware/validate";
import { uuidSchema, paginationSchema } from "@mehflix/shared";
import * as svc from "./disputes.service";

const router = Router();
router.use(authenticate);

router.get("/", validateQuery(paginationSchema), asyncHandler(async (req, res) => {
  res.json(await svc.listMyDisputes(req.auth!.userId, req.query as never));
}));

router.post("/", validateBody(z.object({
  bookingId: uuidSchema,
  reason: z.string().trim().min(5).max(2000),
})), asyncHandler(async (req, res) => {
  res.status(201).json(await svc.createDispute(req.auth!.userId, req.body));
}));

export default router;
