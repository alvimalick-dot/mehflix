import type { SubscriptionPlan, VendorSubscription } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { BadRequestError, ForbiddenError, NotFoundError } from "../../lib/errors";
import { audit } from "../../lib/audit";
import { notify } from "../../lib/notify";
import { recomputeVendorRanking } from "../vendors/ranking.service";

const DAY_MS = 86_400_000;
const PERIOD_DAYS = 30;

type SubscriptionWithPlan = VendorSubscription & { plan: SubscriptionPlan };

function serializePlan(plan: SubscriptionPlan) {
  return {
    id: plan.id,
    code: plan.code,
    name: plan.name,
    priceAmount: plan.priceAmount.toString(),
    currency: plan.currency,
    entitlements: plan.entitlements,
    isActive: plan.isActive,
  };
}

function serializeSubscription(subscription: SubscriptionWithPlan) {
  const now = new Date();
  return {
    id: subscription.id,
    vendorId: subscription.vendorId,
    status: subscription.status,
    currentPeriodStart: subscription.currentPeriodStart,
    currentPeriodEnd: subscription.currentPeriodEnd,
    featuredUntil: subscription.featuredUntil,
    isFeatured: Boolean(subscription.featuredUntil && subscription.featuredUntil > now),
    plan: serializePlan(subscription.plan),
  };
}

function planIsFeatured(plan: SubscriptionPlan): boolean {
  const entitlements = plan.entitlements;
  return Boolean(
    entitlements && typeof entitlements === "object" && !Array.isArray(entitlements) &&
      (entitlements as Record<string, unknown>).featured === true,
  );
}

async function requireVendor(userId: string) {
  const vendor = await prisma.vendor.findFirst({
    where: { ownerUserId: userId, deletedAt: null },
    select: { id: true, suspendedAt: true },
  });
  if (!vendor) throw new NotFoundError("Vendor profile not found.");
  return vendor;
}

export async function listPlans() {
  const plans = await prisma.subscriptionPlan.findMany({
    where: { isActive: true },
    orderBy: { priceAmount: "asc" },
  });
  return plans.map(serializePlan);
}

export async function listAllPlans() {
  const plans = await prisma.subscriptionPlan.findMany({ orderBy: { priceAmount: "asc" } });
  return plans.map(serializePlan);
}

export async function getMySubscription(userId: string) {
  const vendor = await requireVendor(userId);
  const subscription = await prisma.vendorSubscription.findFirst({
    where: { vendorId: vendor.id },
    include: { plan: true },
    orderBy: { createdAt: "desc" },
  });
  return {
    vendorId: vendor.id,
    subscription: subscription ? serializeSubscription(subscription) : null,
  };
}

export async function subscribeVendor(userId: string, input: { planCode: string; months?: number }) {
  const vendor = await requireVendor(userId);
  if (vendor.suspendedAt) throw new ForbiddenError("Suspended vendors cannot subscribe.");

  const plan = await prisma.subscriptionPlan.findUnique({ where: { code: input.planCode } });
  if (!plan || !plan.isActive) throw new BadRequestError("Subscription plan not found or inactive.");

  const months = Math.max(1, Math.min(12, input.months ?? 1));
  const periodMs = months * PERIOD_DAYS * DAY_MS;
  const now = new Date();

  const existing = await prisma.vendorSubscription.findFirst({
    where: { vendorId: vendor.id, status: "active" },
    orderBy: { createdAt: "desc" },
  });

  const periodStart = existing && existing.currentPeriodEnd > now ? existing.currentPeriodStart : now;
  const baseEnd = existing && existing.currentPeriodEnd > now ? existing.currentPeriodEnd : now;
  const currentPeriodEnd = new Date(baseEnd.getTime() + periodMs);

  let featuredUntil = existing?.featuredUntil ?? null;
  if (planIsFeatured(plan)) {
    const baseFeatured = existing?.featuredUntil && existing.featuredUntil > now ? existing.featuredUntil : now;
    featuredUntil = new Date(baseFeatured.getTime() + periodMs);
  }

  const subscription = existing
    ? await prisma.vendorSubscription.update({
      where: { id: existing.id },
      data: { planId: plan.id, status: "active", currentPeriodStart: periodStart, currentPeriodEnd, featuredUntil },
      include: { plan: true },
    })
    : await prisma.vendorSubscription.create({
      data: { vendorId: vendor.id, planId: plan.id, status: "active", currentPeriodStart: periodStart, currentPeriodEnd, featuredUntil },
      include: { plan: true },
    });

  await recomputeVendorRanking(vendor.id);
  await audit(userId, "subscription.subscribe", "vendor_subscription", subscription.id, { planCode: plan.code, months });
  await notify({ userId, type: "subscription.active", payload: { subscriptionId: subscription.id, planCode: plan.code } });

  return serializeSubscription(subscription);
}

export async function cancelMySubscription(userId: string) {
  const vendor = await requireVendor(userId);
  const existing = await prisma.vendorSubscription.findFirst({
    where: { vendorId: vendor.id, status: "active" },
    orderBy: { createdAt: "desc" },
  });
  if (!existing) throw new NotFoundError("No active subscription.");

  const updated = await prisma.vendorSubscription.update({
    where: { id: existing.id },
    data: { status: "cancelled" },
    include: { plan: true },
  });

  await recomputeVendorRanking(vendor.id);
  await audit(userId, "subscription.cancel", "vendor_subscription", updated.id);
  return serializeSubscription(updated);
}

export async function upsertPlan(actorUserId: string, input: {
  code: string;
  name: string;
  priceAmount: number;
  currency?: string;
  entitlements?: unknown;
  isActive?: boolean;
}) {
  const plan = await prisma.subscriptionPlan.upsert({
    where: { code: input.code },
    update: {
      name: input.name,
      priceAmount: BigInt(input.priceAmount),
      currency: input.currency ?? "PKR",
      ...(input.entitlements !== undefined && { entitlements: input.entitlements as never }),
      ...(input.isActive !== undefined && { isActive: input.isActive }),
    },
    create: {
      code: input.code,
      name: input.name,
      priceAmount: BigInt(input.priceAmount),
      currency: input.currency ?? "PKR",
      entitlements: (input.entitlements ?? {}) as never,
      isActive: input.isActive ?? true,
    },
  });
  await audit(actorUserId, "subscription_plan.upsert", "subscription_plan", plan.id, { code: plan.code });
  return serializePlan(plan);
}

export async function listAllSubscriptions(query: { status?: string; page: number; pageSize: number }) {
  const where = query.status ? { status: query.status as never } : {};
  const [total, subscriptions] = await Promise.all([
    prisma.vendorSubscription.count({ where }),
    prisma.vendorSubscription.findMany({
      where,
      include: { plan: true, vendor: { select: { id: true, businessName: true } } },
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  return {
    total,
    page: query.page,
    pageSize: query.pageSize,
    data: subscriptions.map((subscription) => ({
      ...serializeSubscription(subscription),
      vendor: subscription.vendor,
    })),
  };
}
