import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../lib/asyncHandler";
import { authenticate } from "../../middleware/auth";
import { validateBody, validateParams, validateQuery } from "../../middleware/validate";
import { uuidSchema, paginationSchema } from "@mehflix/shared";
import * as svc from "./reviews.service";

const router = Router();

router.get("/vendor/:vendorId", validateParams(z.object({ vendorId: uuidSchema })), validateQuery(paginationSchema), asyncHandler(async (req, res) => {
  res.json(await svc.listVendorReviews(req.params.vendorId, req.query as never));
}));

router.use(authenticate);

router.post("/", validateBody(z.object({
  bookingId: uuidSchema,
  rating: z.number().int().min(1).max(5),
  text: z.string().trim().min(1).max(2000).optional(),
})), asyncHandler(async (req, res) => {
  res.status(201).json(await svc.createReview(req.auth!.userId, req.body));
}));

export default router;
