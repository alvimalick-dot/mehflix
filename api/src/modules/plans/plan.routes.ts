import { Router } from "express";
import { z } from "zod";
import {
  planCancelSchema,
  planMessageSchema,
  planPaySchema,
  planSubmitSchema,
  platformReviewSchema,
  proposalCounterSchema,
  uuidSchema,
} from "@mehflix/shared";
import { asyncHandler } from "../../lib/asyncHandler";
import { authenticate } from "../../middleware/auth";
import { planChatLimiter, planSubmitLimiter } from "../../middleware/rateLimit";
import { validateBody, validateParams } from "../../middleware/validate";
import * as svc from "./plan.service";

/** Customer plans: /api/plans. Every handler is scoped to the signed-in customer's own plans. */
const router = Router();
router.use(authenticate);

const planParam = z.object({ planId: uuidSchema });
const proposalParam = planParam.extend({ proposalId: uuidSchema });

router.post("/", planSubmitLimiter, validateBody(planSubmitSchema), asyncHandler(async (req, res) => {
  res.status(201).json(await svc.submitPlan(req.auth!.userId, req.auth!.roles, req.body));
}));

router.get("/", asyncHandler(async (req, res) => {
  res.json(await svc.listMyPlans(req.auth!.userId));
}));

router.get("/:planId", validateParams(planParam), asyncHandler(async (req, res) => {
  res.json(await svc.getMyPlan(req.auth!.userId, req.params.planId));
}));

router.post("/:planId/messages", planChatLimiter, validateParams(planParam), validateBody(planMessageSchema), asyncHandler(async (req, res) => {
  res.status(201).json(await svc.postCustomerMessage(req.auth!.userId, req.params.planId, req.body.body));
}));

router.post("/:planId/proposals/:proposalId/counter", planChatLimiter, validateParams(proposalParam), validateBody(proposalCounterSchema), asyncHandler(async (req, res) => {
  res.json(await svc.counterProposal(req.auth!.userId, req.params.planId, req.params.proposalId, req.body));
}));

router.post("/:planId/proposals/:proposalId/accept", validateParams(proposalParam), asyncHandler(async (req, res) => {
  res.json(await svc.acceptProposal(req.auth!.userId, req.params.planId, req.params.proposalId));
}));

router.post("/:planId/pay", validateParams(planParam), validateBody(planPaySchema), asyncHandler(async (req, res) => {
  res.json(await svc.payBookingAmount(req.auth!.userId, req.params.planId, req.body.idempotencyKey));
}));

router.get("/:planId/cancellation", validateParams(planParam), asyncHandler(async (req, res) => {
  res.json(await svc.cancellationQuote(req.auth!.userId, req.params.planId));
}));

router.post("/:planId/cancel", validateParams(planParam), validateBody(planCancelSchema), asyncHandler(async (req, res) => {
  res.json(await svc.cancelPlan(req.auth!.userId, req.params.planId, req.body.reason));
}));

router.post("/:planId/review", validateParams(planParam), validateBody(platformReviewSchema), asyncHandler(async (req, res) => {
  res.status(201).json(await svc.reviewMehflix(req.auth!.userId, req.params.planId, req.body));
}));

export default router;
