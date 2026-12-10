import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../lib/asyncHandler";
import { authenticate, requireRole } from "../../middleware/auth";
import { validateBody, validateParams, validateQuery } from "../../middleware/validate";
import { uuidSchema, paginationSchema } from "@mehflix/shared";
import { vendorQueueQuerySchema, vendorReviewSchema, vendorSuspensionSchema } from "@mehflix/shared";
import * as svc from "./admin.service";
import * as reviews from "../reviews/reviews.service";
import * as disputes from "../disputes/disputes.service";
import * as subscriptions from "../subscriptions/subscription.service";
import * as payouts from "../payouts/payout.service";

const router = Router();
router.use(authenticate, requireRole("reviewer", "super_admin"));

const vendorIdParam = z.object({ vendorId: uuidSchema });

// Verification queue
router.get("/vendors", validateQuery(vendorQueueQuerySchema), asyncHandler(async (req, res) => {
  res.json(await svc.listVendorQueue(req.query as never));
}));

router.get("/vendors/:vendorId", validateParams(vendorIdParam), asyncHandler(async (req, res) => {
  res.json(await svc.getVendorAdmin(req.params.vendorId));
}));

router.post("/vendors/:vendorId/review", validateParams(vendorIdParam), validateBody(vendorReviewSchema), asyncHandler(async (req, res) => {
  res.json(await svc.reviewVendor(req.auth!.userId, req.params.vendorId, req.body));
}));

router.post("/vendors/:vendorId/suspend", validateParams(vendorIdParam), validateBody(vendorSuspensionSchema), asyncHandler(async (req, res) => {
  res.json(await svc.suspendVendor(req.auth!.userId, req.params.vendorId, req.body));
}));

router.get("/vendors/:vendorId/documents/:docId/url", validateParams(vendorIdParam.extend({ docId: uuidSchema })), asyncHandler(async (req, res) => {
  res.json(await svc.getSignedDocUrl(req.params.vendorId, req.params.docId));
}));

// Users
router.get("/users", validateQuery(paginationSchema.extend({ q: z.string().optional() })), asyncHandler(async (req, res) => {
  res.json(await svc.listUsers(req.query as never));
}));

// Audit logs
router.get("/audit-logs", validateQuery(paginationSchema), asyncHandler(async (req, res) => {
  res.json(await svc.listAuditLogs(req.query as never));
}));

// Review moderation
router.get("/reviews", validateQuery(paginationSchema.extend({ status: z.enum(["pending", "published", "rejected"]).optional() })), asyncHandler(async (req, res) => {
  res.json(await reviews.listReviewsForModeration(req.query as never));
}));

router.post("/reviews/:reviewId/moderate", validateParams(z.object({ reviewId: uuidSchema })), validateBody(z.object({ action: z.enum(["publish", "reject"]) })), asyncHandler(async (req, res) => {
  res.json(await reviews.moderateReview(req.auth!.userId, req.params.reviewId, req.body.action));
}));

// Dispute queue
router.get("/disputes", validateQuery(paginationSchema.extend({ status: z.enum(["open", "under_review", "resolved", "rejected"]).optional() })), asyncHandler(async (req, res) => {
  res.json(await disputes.listDisputesForAdmin(req.query as never));
}));

router.patch("/disputes/:disputeId", validateParams(z.object({ disputeId: uuidSchema })), validateBody(z.object({
  status: z.enum(["open", "under_review", "resolved", "rejected"]).optional(),
  resolution: z.string().trim().max(2000).optional(),
  assignedTo: uuidSchema.nullable().optional(),
})), asyncHandler(async (req, res) => {
  res.json(await disputes.updateDispute(req.auth!.userId, req.params.disputeId, req.body));
}));

// Analytics — reviewer or super_admin
router.get("/analytics", asyncHandler(async (_req, res) => {
  res.json(await svc.getMarketplaceAnalytics());
}));

// Config — super_admin only below
router.use(requireRole("super_admin"));

// Staff roles (super admin only). Customer/vendor roles are chosen at sign-up and not granted here.
router.post(
  "/users/:userId/roles",
  validateParams(z.object({ userId: uuidSchema })),
  validateBody(z.object({ role: z.enum(["coordinator", "reviewer"]), grant: z.boolean().default(true) })),
  asyncHandler(async (req, res) => {
    res.json(await svc.setStaffRole(req.auth!.userId, req.params.userId, req.body.role, req.body.grant));
  }),
);

router.post("/cities", validateBody(z.object({ slug: z.string(), name: z.string(), region: z.string().optional(), isActive: z.boolean().optional(), isLaunchEnabled: z.boolean().optional() })), asyncHandler(async (req, res) => {
  res.json(await svc.upsertCity(req.auth!.userId, req.body));
}));

router.post("/categories", validateBody(z.object({ slug: z.string(), name: z.string(), description: z.string().optional(), icon: z.string().optional(), isActive: z.boolean().optional(), isLaunchEnabled: z.boolean().optional(), sortOrder: z.number().optional() })), asyncHandler(async (req, res) => {
  res.json(await svc.upsertCategory(req.auth!.userId, req.body));
}));

const defaultSessionSchema = z.object({
  name: z.string().trim().min(1).max(80),
  start: z.string().regex(/^\d{2}:\d{2}$/),
  end: z.string().regex(/^\d{2}:\d{2}$/),
});
router.post("/event-types", validateBody(z.object({ code: z.string(), name: z.string(), description: z.string().optional(), icon: z.string().optional(), isActive: z.boolean().optional(), isLaunchEnabled: z.boolean().optional(), sortOrder: z.number().optional(), metadata: z.object({ defaultSessions: z.array(defaultSessionSchema).max(10).optional() }).passthrough().optional() })), asyncHandler(async (req, res) => {
  res.json(await svc.upsertEventType(req.auth!.userId, req.body));
}));

router.post("/categories/:categoryId/fields", validateParams(z.object({ categoryId: uuidSchema })), validateBody(z.object({ key: z.string(), label: z.string(), dataType: z.enum(["text", "number", "boolean", "select", "multiselect"]), isRequired: z.boolean().optional(), options: z.unknown().optional(), validation: z.unknown().optional(), sortOrder: z.number().optional() })), asyncHandler(async (req, res) => {
  res.json(await svc.upsertCategoryField(req.auth!.userId, req.params.categoryId, req.body));
}));

// Commission: money, so super admins only (reviewers handle verification).
router.put(
  "/vendors/:vendorId/commission",
  requireRole("super_admin"),
  validateParams(vendorIdParam),
  validateBody(z.object({ commissionBps: z.number().int().min(0).max(10_000) }).strict()),
  asyncHandler(async (req, res) => {
    res.json(await svc.setVendorCommission(req.auth!.userId, req.params.vendorId, req.body.commissionBps));
  }),
);

// Vendor payouts: money leaving Mehflix, so super admins only.
router.get(
  "/payouts",
  requireRole("super_admin"),
  validateQuery(z.object({ status: z.enum(["pending", "paid", "cancelled", "all"]).default("pending") })),
  asyncHandler(async (req, res) => {
    res.json(await payouts.listPayouts(req.query.status as "pending" | "paid" | "cancelled" | "all"));
  }),
);

router.post(
  "/payouts/:payoutId/paid",
  requireRole("super_admin"),
  validateParams(z.object({ payoutId: uuidSchema })),
  validateBody(z.object({ reference: z.string().trim().min(3).max(120) }).strict()),
  asyncHandler(async (req, res) => {
    res.json(await payouts.markPayoutPaid(req.auth!.userId, req.params.payoutId, req.body.reference));
  }),
);

router.get("/settings", asyncHandler(async (_req, res) => {
  res.json(await svc.getPlatformSettings());
}));

router.patch("/settings/:key", requireRole("super_admin"), validateParams(z.object({ key: z.string() })), validateBody(z.object({ value: z.unknown() })), asyncHandler(async (req, res) => {
  res.json(await svc.updatePlatformSetting(req.auth!.userId, req.params.key, req.body.value));
}));

// Subscriptions / plans
router.get("/subscription-plans", asyncHandler(async (_req, res) => {
  res.json(await subscriptions.listAllPlans());
}));

router.post("/subscription-plans", validateBody(z.object({
  code: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(120),
  priceAmount: z.number().int().nonnegative(),
  currency: z.string().length(3).optional(),
  entitlements: z.unknown().optional(),
  isActive: z.boolean().optional(),
})), asyncHandler(async (req, res) => {
  res.json(await subscriptions.upsertPlan(req.auth!.userId, req.body));
}));

router.get("/subscriptions", validateQuery(paginationSchema.extend({
  status: z.enum(["active", "past_due", "cancelled", "expired"]).optional(),
})), asyncHandler(async (req, res) => {
  res.json(await subscriptions.listAllSubscriptions(req.query as never));
}));

export default router;
