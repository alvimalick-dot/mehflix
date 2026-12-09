import { Router } from "express";
import { z } from "zod";
import {
  planMessageSchema,
  planStatusSchema,
  teamAddItemSchema,
  teamAssignSchema,
  teamEventManagerSchema,
  teamItemUpdateSchema,
  teamProposalSchema,
  uuidSchema,
} from "@mehflix/shared";
import { asyncHandler } from "../../lib/asyncHandler";
import { authenticate, requireRole } from "../../middleware/auth";
import { validateBody, validateParams, validateQuery } from "../../middleware/validate";
import * as svc from "./team.service";

/**
 * Mehflix team desk: /api/team. Coordinators and super admins only. This router
 * is separate from /api/admin so coordinators get no reviewer powers (vendor
 * documents, verification, refunds).
 */
const router = Router();
router.use(authenticate, requireRole("coordinator", "super_admin"));

const planParam = z.object({ planId: uuidSchema });

router.get("/members", asyncHandler(async (_req, res) => {
  res.json(await svc.listTeamMembers());
}));

// Managing who is on the team is for super admins only.
router.post(
  "/members",
  requireRole("super_admin"),
  validateBody(z.object({ email: z.string().trim().email().max(254) })),
  asyncHandler(async (req, res) => {
    res.status(201).json(await svc.addTeamMember(req.auth!.userId, req.body.email));
  }),
);

router.delete(
  "/members/:userId",
  requireRole("super_admin"),
  validateParams(z.object({ userId: uuidSchema })),
  asyncHandler(async (req, res) => {
    res.json(await svc.removeTeamMember(req.auth!.userId, req.params.userId as string));
  }),
);

router.get(
  "/plans",
  validateQuery(z.object({ status: planStatusSchema.optional(), mine: z.enum(["1", "true"]).optional() })),
  asyncHandler(async (req, res) => {
    const q = req.query as { status?: never; mine?: string };
    res.json(await svc.listPlans(req.auth!.userId, { status: q.status, mine: Boolean(q.mine) }));
  }),
);

router.get("/plans/:planId", validateParams(planParam), asyncHandler(async (req, res) => {
  res.json(await svc.getPlan(req.params.planId));
}));

router.post("/plans/:planId/assign", validateParams(planParam), validateBody(teamAssignSchema), asyncHandler(async (req, res) => {
  res.json(await svc.assignPlan(req.auth!.userId, req.params.planId, req.body.coordinatorId));
}));

router.patch(
  "/plans/:planId/items/:itemId",
  validateParams(planParam.extend({ itemId: uuidSchema })),
  validateBody(teamItemUpdateSchema),
  asyncHandler(async (req, res) => {
    res.json(await svc.updateItem(req.auth!.userId, req.params.planId, req.params.itemId, req.body));
  }),
);

router.post("/plans/:planId/items", validateParams(planParam), validateBody(teamAddItemSchema), asyncHandler(async (req, res) => {
  res.status(201).json(await svc.addItem(req.auth!.userId, req.params.planId, req.body));
}));

router.post("/plans/:planId/proposals", validateParams(planParam), validateBody(teamProposalSchema), asyncHandler(async (req, res) => {
  res.status(201).json(await svc.sendProposal(req.auth!.userId, req.params.planId, req.body));
}));

router.post("/plans/:planId/messages", validateParams(planParam), validateBody(planMessageSchema), asyncHandler(async (req, res) => {
  res.status(201).json(await svc.postTeamMessage(req.auth!.userId, req.params.planId, req.body.body));
}));

router.post("/plans/:planId/event-manager", validateParams(planParam), validateBody(teamEventManagerSchema), asyncHandler(async (req, res) => {
  res.json(await svc.setEventManager(req.auth!.userId, req.params.planId, req.body.userId));
}));

router.post("/plans/:planId/complete", validateParams(planParam), asyncHandler(async (req, res) => {
  res.json(await svc.completePlan(req.auth!.userId, req.params.planId));
}));

export default router;
