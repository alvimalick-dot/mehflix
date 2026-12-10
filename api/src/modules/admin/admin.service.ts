import { prisma } from "../../config/prisma";
import { supabaseAdmin } from "../../config/supabase";
import { env } from "../../config/env";
import { canTransition, VERIFICATION_TRANSITIONS } from "@mehflix/shared";
import { BadRequestError, NotFoundError, UnprocessableError } from "../../lib/errors";
import { notify } from "../../lib/notify";
import { audit } from "../../lib/audit";
import { vendorPrivateInclude, toPrivateVendor } from "../vendors/vendor.serialize";
import { recomputeVendorRanking } from "../vendors/ranking.service";
import { ADVANCE_PERCENT_KEY, MANAGEMENT_FEE_KEY, bookingAmountPercent } from "../plans/plan.common";

export async function listVendorQueue(query: {
  status?: string; q?: string; page: number; pageSize: number;
}) {
  const where = {
    deletedAt: null,
    ...(query.status && { verificationStatus: query.status as never }),
    ...(query.q && {
      OR: [
        { businessName: { contains: query.q, mode: "insensitive" as const } },
        { owner: { email: { contains: query.q, mode: "insensitive" as const } } },
      ],
    }),
  };
  const [total, vendors] = await Promise.all([
    prisma.vendor.count({ where }),
    prisma.vendor.findMany({
      where,
      include: vendorPrivateInclude,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  return { total, page: query.page, pageSize: query.pageSize, data: vendors.map(toPrivateVendor) };
}

export async function getVendorAdmin(vendorId: string) {
  const vendor = await prisma.vendor.findUnique({ where: { id: vendorId }, include: vendorPrivateInclude });
  if (!vendor) throw new NotFoundError("Vendor not found.");
  return toPrivateVendor(vendor);
}

export async function reviewVendor(actorUserId: string, vendorId: string, input: {
  action: "start_review" | "approve" | "reject" | "needs_more_info";
  reasonCode?: string; reasonText?: string;
}) {
  const vendor = await prisma.vendor.findUnique({ where: { id: vendorId } });
  if (!vendor) throw new NotFoundError("Vendor not found.");

  const transitionMap: Record<string, string> = {
    start_review: "under_review",
    approve: "approved",
    reject: "rejected",
    needs_more_info: "needs_more_info",
  };
  const toStatus = transitionMap[input.action] as keyof typeof VERIFICATION_TRANSITIONS;
  const fromStatus = vendor.verificationStatus as keyof typeof VERIFICATION_TRANSITIONS;

  if (!canTransition(VERIFICATION_TRANSITIONS, fromStatus, toStatus)) {
    throw new UnprocessableError(`Cannot transition from ${fromStatus} to ${toStatus}.`);
  }

  if (input.action === "reject" && !input.reasonCode) {
    throw new BadRequestError("A rejection reason code is required.");
  }
  if (input.action === "needs_more_info" && !input.reasonText) {
    throw new BadRequestError("Explain what additional information is required.");
  }

  const trustTier = input.action === "approve" ? "verified" : vendor.trustTier;

  await prisma.vendor.update({
    where: { id: vendorId },
    data: { verificationStatus: toStatus, trustTier },
  });

  await prisma.verificationEvent.create({
    data: {
      vendorId,
      fromStatus: vendor.verificationStatus,
      toStatus,
      actorUserId,
      reasonCode: input.reasonCode ?? null,
      reasonText: input.reasonText ?? null,
    },
  });

  await audit(actorUserId, `vendor.${input.action}`, "vendor", vendorId, { reasonCode: input.reasonCode });
  await notify({ userId: vendor.ownerUserId, type: `vendor.${input.action}`, payload: { vendorId, reasonCode: input.reasonCode, reasonText: input.reasonText } });

  if (toStatus === "approved") {
    await recomputeVendorRanking(vendorId);
  }

  return getVendorAdmin(vendorId);
}

export async function suspendVendor(actorUserId: string, vendorId: string, input: { suspended: boolean; reason?: string }) {
  const vendor = await prisma.vendor.findUnique({ where: { id: vendorId } });
  if (!vendor) throw new NotFoundError("Vendor not found.");

  await prisma.vendor.update({
    where: { id: vendorId },
    data: {
      suspendedAt: input.suspended ? new Date() : null,
      suspendedReason: input.suspended ? (input.reason ?? null) : null,
    },
  });

  await audit(actorUserId, input.suspended ? "vendor.suspended" : "vendor.unsuspended", "vendor", vendorId);
  await notify({ userId: vendor.ownerUserId, type: input.suspended ? "vendor.suspended" : "vendor.unsuspended", payload: { vendorId } });
  return { suspended: input.suspended };
}

export async function getSignedDocUrl(vendorId: string, docId: string) {
  const doc = await prisma.vendorDocument.findUnique({ where: { id: docId } });
  if (!doc || doc.vendorId !== vendorId) throw new NotFoundError("Document not found.");
  const { data, error } = await supabaseAdmin.storage
    .from(env.SUPABASE_DOCUMENTS_BUCKET)
    .createSignedUrl(doc.storagePath, 300);
  if (error || !data) throw new BadRequestError("Could not generate signed URL.");
  return { url: data.signedUrl, expiresIn: 300 };
}

// Users
export async function listUsers(query: { q?: string; page: number; pageSize: number }) {
  const where = query.q
    ? { OR: [{ email: { contains: query.q, mode: "insensitive" as const } }, { profile: { displayName: { contains: query.q, mode: "insensitive" as const } } }] }
    : {};
  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      include: { roles: true, profile: true },
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  return { total, page: query.page, pageSize: query.pageSize, data: users };
}

export async function listAuditLogs(query: { page: number; pageSize: number }) {
  const [total, logs] = await Promise.all([
    prisma.auditLog.count(),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  return { total, page: query.page, pageSize: query.pageSize, data: logs };
}

/** Grant or remove a staff role (coordinator / reviewer). Super admin only (router guard). */
export async function setStaffRole(actorUserId: string, userId: string, role: "coordinator" | "reviewer", grant: boolean) {
  const user = await prisma.user.findUnique({ where: { id: userId }, include: { roles: true } });
  if (!user) throw new NotFoundError("User not found.");
  if (grant) {
    await prisma.userRole.upsert({ where: { userId_role: { userId, role } }, update: {}, create: { userId, role } });
  } else {
    await prisma.userRole.deleteMany({ where: { userId, role } });
  }
  await audit(actorUserId, grant ? "role.grant" : "role.revoke", "user", userId, { role });
  const roles = await prisma.userRole.findMany({ where: { userId }, select: { role: true } });
  return { userId, roles: roles.map((r) => r.role) };
}

// Config management
export async function upsertCity(actorUserId: string, data: { slug: string; name: string; region?: string; isActive?: boolean; isLaunchEnabled?: boolean }) {
  const city = await prisma.city.upsert({
    where: { slug: data.slug },
    update: { name: data.name, region: data.region ?? null, isActive: data.isActive ?? true, isLaunchEnabled: data.isLaunchEnabled ?? false },
    create: { slug: data.slug, name: data.name, region: data.region ?? null, isActive: data.isActive ?? true, isLaunchEnabled: data.isLaunchEnabled ?? false },
  });
  await audit(actorUserId, "city.upsert", "city", city.id);
  return city;
}

export async function upsertCategory(actorUserId: string, data: { slug: string; name: string; description?: string; icon?: string; isActive?: boolean; isLaunchEnabled?: boolean; sortOrder?: number }) {
  const cat = await prisma.vendorCategory.upsert({
    where: { slug: data.slug },
    update: { name: data.name, description: data.description ?? null, icon: data.icon ?? null, isActive: data.isActive ?? true, isLaunchEnabled: data.isLaunchEnabled ?? false, sortOrder: data.sortOrder ?? 0 },
    create: { slug: data.slug, name: data.name, description: data.description ?? null, icon: data.icon ?? null, isActive: data.isActive ?? true, isLaunchEnabled: data.isLaunchEnabled ?? false, sortOrder: data.sortOrder ?? 0 },
  });
  await audit(actorUserId, "category.upsert", "vendor_category", cat.id);
  return cat;
}

export async function upsertEventType(actorUserId: string, data: { code: string; name: string; description?: string; icon?: string; isActive?: boolean; isLaunchEnabled?: boolean; sortOrder?: number; metadata?: Record<string, unknown> }) {
  // metadata (e.g. defaultSessions) is only replaced when the caller sends it, so
  // editing a name from the catalog never wipes the configured sessions.
  const et = await prisma.eventType.upsert({
    where: { code: data.code },
    update: {
      name: data.name, description: data.description ?? null, icon: data.icon ?? null, isActive: data.isActive ?? true, isLaunchEnabled: data.isLaunchEnabled ?? false, sortOrder: data.sortOrder ?? 0,
      ...(data.metadata !== undefined && { metadata: data.metadata as never }),
    },
    create: { code: data.code, name: data.name, description: data.description ?? null, icon: data.icon ?? null, isActive: data.isActive ?? true, isLaunchEnabled: data.isLaunchEnabled ?? false, sortOrder: data.sortOrder ?? 0, metadata: (data.metadata ?? undefined) as never },
  });
  await audit(actorUserId, "event_type.upsert", "event_type", et.id);
  return et;
}

export async function upsertCategoryField(actorUserId: string, categoryId: string, data: {
  key: string; label: string; dataType: string; isRequired?: boolean; options?: unknown; validation?: unknown; sortOrder?: number;
}) {
  const field = await prisma.categoryFieldDefinition.upsert({
    where: { categoryId_key: { categoryId, key: data.key } },
    update: { label: data.label, isRequired: data.isRequired ?? false, options: data.options as never, validation: data.validation as never, sortOrder: data.sortOrder ?? 0 },
    create: { categoryId, key: data.key, label: data.label, dataType: data.dataType as never, isRequired: data.isRequired ?? false, options: data.options as never, validation: data.validation as never, sortOrder: data.sortOrder ?? 0 },
  });
  await audit(actorUserId, "category_field.upsert", "category_field_definition", field.id);
  return field;
}

export async function getPlatformSettings() {
  return prisma.platformSetting.findMany({ orderBy: { key: "asc" } });
}

/**
 * Set one vendor's commission (basis points). Mehflix takes it out of the advance, so it
 * can never be more than the advance percent. Applies to proposals sent from now on.
 */
export async function setVendorCommission(actorUserId: string, vendorId: string, commissionBps: number) {
  const vendor = await prisma.vendor.findUnique({ where: { id: vendorId }, select: { id: true, deletedAt: true, commissionBps: true } });
  if (!vendor || vendor.deletedAt) throw new NotFoundError("Vendor not found.");
  const pct = await bookingAmountPercent();
  if (commissionBps > Math.round(pct * 100)) {
    throw new UnprocessableError(`Commission can't be more than the ${pct}% advance, because Mehflix takes it out of the advance.`);
  }
  const updated = await prisma.vendor.update({
    where: { id: vendorId },
    data: { commissionBps, commissionSetAt: new Date(), commissionSetByUserId: actorUserId },
    include: vendorPrivateInclude,
  });
  await audit(actorUserId, "vendor.commission", "vendor", vendorId, { from: vendor.commissionBps, to: commissionBps });
  return toPrivateVendor(updated);
}

export async function updatePlatformSetting(actorUserId: string, key: string, value: unknown) {
  if (key === MANAGEMENT_FEE_KEY && (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0 || value > 100_000_000_00)) {
    throw new BadRequestError("The management fee must be a whole amount in paisa, from 0 up to Rs 10 crore.");
  }
  if (key === ADVANCE_PERCENT_KEY) {
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0 || value > 100) {
      throw new BadRequestError("The advance must be a percentage above 0 and at most 100.");
    }
    const above = await prisma.vendor.findMany({
      where: { deletedAt: null, commissionBps: { gt: Math.round(value * 100) } },
      select: { businessName: true },
      orderBy: { commissionBps: "desc" },
      take: 6,
    });
    if (above.length > 0) {
      const names = above.slice(0, 5).map((v) => v.businessName).join(", ");
      throw new UnprocessableError(`Lower these vendors' commission first, it would be above a ${value}% advance: ${names}${above.length > 5 ? " and more" : ""}.`);
    }
  }
  const setting = await prisma.platformSetting.upsert({
    where: { key },
    update: { value: value as never, updatedByUserId: actorUserId },
    create: { key, value: value as never, updatedByUserId: actorUserId },
  });
  await audit(actorUserId, "platform_setting.update", "platform_setting", key, { value });
  return setting;
}

// Marketplace analytics (Milestone 3)
export async function getMarketplaceAnalytics() {
  const now = new Date();
  const since = new Date(now.getTime() - 30 * 24 * 3_600_000);

  const [
    totalUsers,
    newUsers30d,
    vendorsByStatus,
    bookingsByStatus,
    newBookings30d,
    payments,
    refunds,
    escrowByDirection,
    openDisputes,
    pendingReviews,
    activeSubscriptions,
    featuredSubscriptions,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { createdAt: { gte: since } } }),
    prisma.vendor.groupBy({
      by: ["verificationStatus"],
      where: { deletedAt: null },
      _count: { _all: true },
    }),
    prisma.booking.groupBy({
      by: ["status"],
      where: { deletedAt: null },
      _count: { _all: true },
    }),
    prisma.booking.count({ where: { deletedAt: null, createdAt: { gte: since } } }),
    prisma.payment.aggregate({
      where: { status: "succeeded" },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    prisma.refund.aggregate({ where: { status: "succeeded" }, _sum: { amount: true } }),
    prisma.ledgerEntry.groupBy({
      by: ["account", "direction"],
      where: { account: { in: ["platform_escrow", "vendor_payable", "mehflix_commission", "management_fee"] } },
      _sum: { amount: true },
    }),
    prisma.dispute.count({ where: { status: { in: ["open", "under_review"] } } }),
    prisma.review.count({ where: { moderationStatus: "pending" } }),
    prisma.vendorSubscription.count({ where: { status: "active" } }),
    prisma.vendorSubscription.count({ where: { status: "active", featuredUntil: { gt: now } } }),
  ]);

  const grossPaid = payments._sum.amount ?? 0n;
  const refunded = refunds._sum.amount ?? 0n;
  const balanceOf = (account: string) => {
    const sum = (direction: string) => escrowByDirection.find((row) => row.account === account && row.direction === direction)?._sum.amount ?? 0n;
    return sum("credit") - sum("debit");
  };

  return {
    generatedAt: now.toISOString(),
    users: { total: totalUsers, newLast30Days: newUsers30d },
    vendors: Object.fromEntries(vendorsByStatus.map((row) => [row.verificationStatus, row._count._all])),
    bookings: {
      byStatus: Object.fromEntries(bookingsByStatus.map((row) => [row.status, row._count._all])),
      newLast30Days: newBookings30d,
    },
    payments: {
      succeededCount: payments._count._all,
      grossPaid: grossPaid.toString(),
      refunded: refunded.toString(),
      netPaid: (grossPaid - refunded).toString(),
    },
    ledger: {
      platformEscrowBalance: balanceOf("platform_escrow").toString(),
      // Vendors' share of advances not yet transferred.
      vendorPayableBalance: balanceOf("vendor_payable").toString(),
      commissionEarned: balanceOf("mehflix_commission").toString(),
      managementFeesEarned: balanceOf("management_fee").toString(),
    },
    disputes: { open: openDisputes },
    reviews: { pendingModeration: pendingReviews },
    subscriptions: { active: activeSubscriptions, featured: featuredSubscriptions },
  };
}
