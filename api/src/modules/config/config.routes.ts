import { Router } from "express";
import { asyncHandler } from "../../lib/asyncHandler";
import { prisma } from "../../config/prisma";
import { paymentMode } from "../../lib/payments/provider";
import { bookingAmountPercent, managementFeeMinor, planRefundRules } from "../plans/plan.common";
import { listPlans as listSubscriptionPlans } from "../subscriptions/subscription.service";

const router = Router();

/** Customers only see cities, categories and event types that are active AND launched. */
const LAUNCHED = { isActive: true, isLaunchEnabled: true } as const;

router.get("/cities", asyncHandler(async (_req, res) => {
  res.json(await prisma.city.findMany({ where: LAUNCHED, orderBy: { name: "asc" } }));
}));

router.get("/categories", asyncHandler(async (_req, res) => {
  res.json(await prisma.vendorCategory.findMany({
    where: LAUNCHED,
    include: { subtypes: { where: { isActive: true } }, fieldDefinitions: { orderBy: { sortOrder: "asc" } } },
    orderBy: { sortOrder: "asc" },
  }));
}));

router.get("/event-types", asyncHandler(async (_req, res) => {
  res.json(await prisma.eventType.findMany({
    where: LAUNCHED,
    include: {
      categorySuggestions: { where: { category: LAUNCHED }, include: { category: true }, orderBy: { sortOrder: "asc" } },
      checklistItems: { orderBy: { sortOrder: "asc" } },
    },
    orderBy: { sortOrder: "asc" },
  }));
}));

// Prices are BigInt in the database; the subscriptions serializer turns them into strings.
router.get("/subscription-plans", asyncHandler(async (_req, res) => {
  res.json(await listSubscriptionPlans());
}));

/** Plan cancellation rules shown to customers before they pay or cancel. */
router.get("/refund-rules", asyncHandler(async (_req, res) => {
  res.json(await planRefundRules());
}));

/**
 * Booking amount % (shown on the proposal and checkout), and whether checkout can
 * take a payment online. `testPayments` means no real money moves.
 */
router.get("/booking-amount", asyncHandler(async (_req, res) => {
  const { onlinePayments, testPayments } = paymentMode();
  const fee = await managementFeeMinor();
  res.json({ percent: await bookingAmountPercent(), onlinePayments, testPayments, managementFeeMinor: fee === null ? null : fee.toString() });
}));

export default router;
