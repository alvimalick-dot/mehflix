/**
 * Mehflix team (coordinator) side of the managed marketplace. Only coordinators
 * and super admins reach these functions (router guard). The team sees vendor
 * contact details and cost prices; customers never do.
 */
import { setStaffRole } from "../admin/admin.service";
import { Prisma } from "@prisma/client";
import type { PlanStatus } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { liveVendorWhere } from "../vendors/vendor.serialize";
import { BadRequestError, NotFoundError, UnprocessableError } from "../../lib/errors";
import { notify } from "../../lib/notify";
import { audit } from "../../lib/audit";
import { recomputeVendorRanking } from "../vendors/ranking.service";
import { advanceOf, bookingAmountPercent, commissionOf, isTeamMember, managementFeeMinor, setPlanStatus } from "../plans/plan.common";

const teamPlanInclude = {
  customer: { select: { id: true, email: true, phone: true, profile: { select: { displayName: true } } } },
  coordinator: { select: { id: true, profile: { select: { displayName: true } } } },
  eventManager: { select: { id: true, phone: true, profile: { select: { displayName: true } } } },
  event: {
    include: {
      type: { select: { code: true, name: true } },
      city: { select: { slug: true, name: true } },
      sessions: { orderBy: { startsAt: "asc" as const } },
    },
  },
  items: {
    orderBy: { createdAt: "asc" as const },
    include: {
      vendor: {
        select: {
          id: true, slug: true, businessName: true, phone: true, addressLine: true, commissionBps: true,
          owner: { select: { email: true, phone: true } },
          category: { select: { slug: true, name: true } },
          packages: { where: { isActive: true, deletedAt: null }, select: { id: true, name: true, pricingMode: true, priceAmount: true, priceMaxAmount: true, priceUnit: true } },
        },
      },
      package: { select: { id: true, name: true } },
      eventSession: { select: { id: true, name: true, startsAt: true, endsAt: true } },
      cost: true,
      bookings: { where: { deletedAt: null }, select: { id: true, status: true } },
    },
  },
  proposals: { orderBy: { version: "desc" as const }, include: { lines: true } },
  messages: { orderBy: { createdAt: "asc" as const }, include: { author: { select: { profile: { select: { displayName: true } } } } } },
  statusEvents: { orderBy: { createdAt: "asc" as const } },
  payments: { orderBy: { createdAt: "desc" as const }, include: { refunds: true } },
} satisfies Prisma.PlanRequestInclude;

type TeamPlan = Prisma.PlanRequestGetPayload<{ include: typeof teamPlanInclude }>;
const s = (v: bigint | null | undefined) => (v === null || v === undefined ? null : v.toString());

async function toTeamPlan(p: TeamPlan) {
  const pct = await bookingAmountPercent();
  const latest = p.proposals[0];
  const commissionTotal = latest ? latest.lines.reduce((sum, l) => sum + (l.commissionMinor ?? 0n), 0n) : null;
  return {
    id: p.id,
    status: p.status,
    serviceLevel: p.serviceLevel,
    submittedAt: p.submittedAt,
    bookedAt: p.bookedAt,
    completedAt: p.completedAt,
    cancelledAt: p.cancelledAt,
    cancelReason: p.cancelReason,
    notes: p.customerNotes,
    customer: { id: p.customer.id, name: p.customer.profile?.displayName ?? null, email: p.customer.email, phone: p.customer.phone },
    coordinator: p.coordinator ? { id: p.coordinator.id, name: p.coordinator.profile?.displayName ?? null } : null,
    eventManager: p.eventManager ? { id: p.eventManager.id, name: p.eventManager.profile?.displayName ?? null, phone: p.eventManager.phone } : null,
    event: {
      id: p.event.id,
      title: p.event.title,
      type: p.event.type,
      city: p.event.city,
      guestCount: p.event.guestCount,
      budgetMinMinor: s(p.event.budgetMin),
      budgetMaxMinor: s(p.event.budgetMax),
      sessions: p.event.sessions.map((x) => ({ id: x.id, name: x.name, startsAt: x.startsAt, endsAt: x.endsAt })),
    },
    items: p.items.map((it) => ({
      id: it.id,
      vendorStatus: it.vendorStatus,
      addedByTeam: it.addedByTeam,
      replacesItemId: it.replacesItemId,
      notes: it.customerNotes,
      vendor: {
        id: it.vendor.id,
        slug: it.vendor.slug,
        businessName: it.vendor.businessName,
        category: it.vendor.category,
        phone: it.vendor.phone ?? it.vendor.owner.phone,
        email: it.vendor.owner.email,
        address: it.vendor.addressLine,
        packages: it.vendor.packages.map((pk) => ({ ...pk, priceAmount: s(pk.priceAmount), priceMaxAmount: s(pk.priceMaxAmount) })),
      },
      package: it.package,
      session: it.eventSession,
      /** The vendor's own price for this job (what a customer would pay going direct). */
      vendorPriceMinor: s(it.cost?.vendorCostMinor),
      commissionBps: it.vendor.commissionBps,
      costNotes: it.cost?.notes ?? null,
      bookings: it.bookings,
    })),
    proposals: p.proposals.map((pr) => ({
      id: pr.id,
      version: pr.version,
      status: pr.status,
      totalMinor: pr.totalMinor.toString(),
      managementFeeMinor: pr.managementFeeMinor.toString(),
      validUntil: pr.validUntil,
      message: pr.message,
      // Counter-offers were removed; kept for proposals made before that.
      counterAmountMinor: s(pr.counterAmountMinor),
      counterMessage: pr.counterMessage,
      counteredAt: pr.counteredAt,
      acceptedAt: pr.acceptedAt,
      createdAt: pr.createdAt,
      lines: pr.lines.map((l) => ({
        planItemId: l.planItemId,
        priceMinor: l.priceMinor.toString(),
        commissionBps: l.commissionBps,
        commissionMinor: s(l.commissionMinor),
        vendorPayoutMinor: l.commissionMinor === null ? null : (l.priceMinor - l.commissionMinor).toString(),
      })),
    })),
    money: {
      latestProposalTotalMinor: s(latest?.totalMinor),
      /** Mehflix's earnings on the latest proposal: the sum of its line commissions. */
      commissionMinor: s(commissionTotal),
      vendorPayoutTotalMinor: latest && commissionTotal !== null ? (latest.totalMinor - latest.managementFeeMinor - commissionTotal).toString() : null,
      bookingAmountPercent: pct,
      bookingAmountMinor: latest ? advanceOf(latest, pct).toString() : null,
      managementFeeMinor: latest ? latest.managementFeeMinor.toString() : null,
      payments: p.payments.map((x) => ({ id: x.id, amount: x.amount.toString(), status: x.status, provider: x.provider, createdAt: x.createdAt, refunded: x.refunds.reduce((a, r) => a + r.amount, 0n).toString() })),
    },
    messages: p.messages.map((m) => ({ id: m.id, fromTeam: m.fromTeam, author: m.author.profile?.displayName ?? null, body: m.body, createdAt: m.createdAt })),
    timeline: p.statusEvents.map((e) => ({ from: e.fromStatus, to: e.toStatus, at: e.createdAt, reason: e.reason })),
  };
}

async function load(planId: string): Promise<TeamPlan> {
  const plan = await prisma.planRequest.findUnique({ where: { id: planId }, include: teamPlanInclude });
  if (!plan) throw new NotFoundError("Plan not found.");
  return plan;
}

const reload = async (planId: string) => toTeamPlan(await load(planId));

// ---------------------------------------------------------------------------

export async function listPlans(userId: string, query: { status?: PlanStatus; mine?: boolean }) {
  const plans = await prisma.planRequest.findMany({
    where: { ...(query.status && { status: query.status }), ...(query.mine && { assignedCoordinatorId: userId }) },
    orderBy: { submittedAt: "desc" },
    take: 200,
    include: {
      customer: { select: { profile: { select: { displayName: true } }, email: true } },
      coordinator: { select: { profile: { select: { displayName: true } } } },
      event: { select: { title: true, guestCount: true, type: { select: { name: true } }, city: { select: { name: true } }, sessions: { orderBy: { startsAt: "asc" }, take: 1, select: { startsAt: true } } } },
      _count: { select: { items: true, messages: true } },
    },
  });
  return plans.map((p) => ({
    id: p.id,
    status: p.status,
    serviceLevel: p.serviceLevel,
    submittedAt: p.submittedAt,
    customer: p.customer.profile?.displayName ?? p.customer.email,
    coordinator: p.coordinator?.profile?.displayName ?? null,
    event: { title: p.event.title, type: p.event.type?.name ?? null, city: p.event.city?.name ?? null, guestCount: p.event.guestCount, startsAt: p.event.sessions[0]?.startsAt ?? null },
    itemCount: p._count.items,
    messageCount: p._count.messages,
  }));
}

export async function getPlan(planId: string) {
  return reload(planId);
}

export async function listTeamMembers() {
  const users = await prisma.user.findMany({
    where: { status: "active", roles: { some: { role: { in: ["coordinator", "super_admin"] } } } },
    select: {
      id: true,
      email: true,
      phone: true,
      profile: { select: { displayName: true } },
      roles: { select: { role: true } },
      _count: { select: { coordinatedPlans: { where: { status: { notIn: ["completed", "cancelled"] } } } } },
    },
    orderBy: { email: "asc" },
  });
  return users.map((u) => ({
    id: u.id,
    email: u.email,
    phone: u.phone,
    name: u.profile?.displayName ?? u.email,
    isAdmin: u.roles.some((r) => r.role === "super_admin"),
    isPlanner: u.roles.some((r) => r.role === "coordinator"),
    openPlans: u._count.coordinatedPlans,
  }));
}

/** Super admin: give an existing account the planner (coordinator) role. They must have signed up first. */
export async function addTeamMember(actorId: string, email: string) {
  const normalizedEmail = email.trim();
  const user = await prisma.user.findFirst({
    where: { email: { equals: normalizedEmail, mode: "insensitive" } },
  });
  if (!user) throw new NotFoundError("No Mehflix account uses that email. Ask them to sign up first, then add them.");
  await setStaffRole(actorId, user.id, "coordinator", true);
  return listTeamMembers();
}

/** Super admin: take the planner role away. Their plans stay assigned until someone reassigns them. */
export async function removeTeamMember(actorId: string, userId: string) {
  await setStaffRole(actorId, userId, "coordinator", false);
  return listTeamMembers();
}

export async function assignPlan(actorId: string, planId: string, coordinatorId?: string) {
  const target = coordinatorId ?? actorId;
  if (!(await isTeamMember(target))) throw new BadRequestError("Assign a Mehflix team member.");
  const plan = await load(planId);
  await prisma.$transaction(async (tx) => {
    await tx.planRequest.update({ where: { id: planId }, data: { assignedCoordinatorId: target } });
    if (plan.status === "submitted") await setPlanStatus(tx, plan, "in_review", actorId, "assigned to the team");
  });
  if (plan.status === "submitted") await notify({ userId: plan.customerUserId, type: "plan.in_review", payload: { planId } });
  await audit(actorId, "plan.assign", "plan_request", planId, { coordinatorId: target });
  return reload(planId);
}

export async function updateItem(actorId: string, planId: string, itemId: string, input: { vendorStatus?: "pending" | "confirmed" | "declined"; vendorCostMinor?: number; costNotes?: string }) {
  const item = await prisma.planItem.findFirst({ where: { id: itemId, planRequestId: planId } });
  if (!item) throw new NotFoundError("Plan item not found.");
  if (item.vendorStatus === "replaced") throw new UnprocessableError("This vendor was replaced.");
  await prisma.$transaction(async (tx) => {
    if (input.vendorStatus) await tx.planItem.update({ where: { id: itemId }, data: { vendorStatus: input.vendorStatus } });
    if (input.vendorCostMinor !== undefined || input.costNotes !== undefined) {
      await tx.planItemCost.upsert({
        where: { planItemId: itemId },
        update: {
          ...(input.vendorCostMinor !== undefined && { vendorCostMinor: BigInt(input.vendorCostMinor) }),
          ...(input.costNotes !== undefined && { notes: input.costNotes }),
          updatedByUserId: actorId,
        },
        create: { planItemId: itemId, vendorCostMinor: BigInt(input.vendorCostMinor ?? 0), notes: input.costNotes ?? null, updatedByUserId: actorId },
      });
    }
  });
  await audit(actorId, "plan.item_update", "plan_item", itemId, { vendorStatus: input.vendorStatus, costSet: input.vendorCostMinor !== undefined });
  return reload(planId);
}

/** Add a vendor to the plan, usually to replace one that declined. */
export async function addItem(actorId: string, planId: string, input: {
  vendorId: string; packageId?: string; eventSessionId?: string; replacesItemId?: string; notes?: string; vendorCostMinor?: number;
}) {
  const plan = await load(planId);
  if (["booked", "completed", "cancelled"].includes(plan.status)) throw new UnprocessableError("This plan can't be changed now.");
  const vendor = await prisma.vendor.findFirst({
    where: { id: input.vendorId, ...liveVendorWhere },
    select: { id: true, categoryId: true, packages: { where: { isActive: true, deletedAt: null }, select: { id: true } } },
  });
  if (!vendor) throw new BadRequestError("That vendor isn't available.");
  if (input.packageId && !vendor.packages.some((p) => p.id === input.packageId)) throw new BadRequestError("Unknown package for this vendor.");
  const sessionIds = plan.event.sessions.map((x) => x.id);
  if (input.eventSessionId && !sessionIds.includes(input.eventSessionId)) throw new BadRequestError("Unknown event day.");
  let sessionId = input.eventSessionId ?? sessionIds[0] ?? null;
  if (input.replacesItemId) {
    const old = plan.items.find((i) => i.id === input.replacesItemId);
    if (!old) throw new BadRequestError("Unknown item to replace.");
    sessionId = input.eventSessionId ?? old.eventSessionId ?? sessionId;
  }

  await prisma.$transaction(async (tx) => {
    const created = await tx.planItem.create({
      data: {
        planRequestId: planId,
        vendorId: vendor.id,
        packageId: input.packageId ?? null,
        categoryId: vendor.categoryId,
        eventSessionId: sessionId,
        customerNotes: input.notes ?? null,
        replacesItemId: input.replacesItemId ?? null,
        addedByTeam: true,
        vendorStatus: "confirmed",
      },
    });
    if (input.replacesItemId) await tx.planItem.update({ where: { id: input.replacesItemId }, data: { vendorStatus: "replaced" } });
    if (input.vendorCostMinor !== undefined) {
      await tx.planItemCost.create({ data: { planItemId: created.id, vendorCostMinor: BigInt(input.vendorCostMinor), updatedByUserId: actorId } });
    }
  });
  await audit(actorId, "plan.item_add", "plan_request", planId, { vendorId: vendor.id, replaces: input.replacesItemId ?? null });
  return reload(planId);
}

/**
 * Send the customer a proposal: a Mehflix price per confirmed vendor. A new version
 * supersedes any open one. Alternatives (replacements) are approved by accepting.
 */
export async function sendProposal(actorId: string, planId: string, input: { lines: Array<{ planItemId: string; priceMinor: number }>; validUntil?: string; message?: string }) {
  const plan = await load(planId);
  if (!["submitted", "in_review", "proposal_sent", "negotiating"].includes(plan.status)) {
    throw new UnprocessableError("A proposal can't be sent at this stage.");
  }
  const ids = new Set(input.lines.map((l) => l.planItemId));
  if (ids.size !== input.lines.length) throw new BadRequestError("Each vendor can appear once in a proposal.");
  for (const line of input.lines) {
    const item = plan.items.find((i) => i.id === line.planItemId);
    if (!item) throw new BadRequestError("A proposal line points at a vendor that isn't in this plan.");
    if (item.vendorStatus !== "confirmed") throw new UnprocessableError(`Confirm ${item.vendor.businessName} with the vendor before proposing a price.`);
    // Never more than the vendor's own price: customers pay the direct price or less.
    const vendorPrice = item.cost?.vendorCostMinor;
    if (vendorPrice !== undefined && vendorPrice > 0n && BigInt(line.priceMinor) > vendorPrice) {
      throw new UnprocessableError(`The price for ${item.vendor.businessName} is above the vendor's own price. Mehflix never charges more than going direct.`);
    }
    if (item.vendor.commissionBps === null) {
      throw new UnprocessableError(`${item.vendor.businessName} has no commission set. Ask a super admin to set one before proposing.`);
    }
  }
  const linesTotal = input.lines.reduce((sum, l) => sum + BigInt(l.priceMinor), 0n);
  if (linesTotal <= 0n) throw new BadRequestError("The proposal total must be above zero.");
  let fee = 0n;
  if (plan.serviceLevel === "managed") {
    const configured = await managementFeeMinor();
    if (configured === null) throw new UnprocessableError("Set the full-management fee in admin settings before proposing a managed plan.");
    fee = configured;
  }
  const total = linesTotal + fee;
  const validUntil = input.validUntil ? new Date(input.validUntil) : new Date(Date.now() + 7 * 24 * 3_600_000);
  if (validUntil <= new Date()) throw new BadRequestError("The proposal must be valid in the future.");
  const version = (plan.proposals[0]?.version ?? 0) + 1;

  await prisma.$transaction(async (tx) => {
    await tx.proposal.updateMany({ where: { planRequestId: planId, status: { in: ["sent", "countered"] } }, data: { status: "superseded" } });
    await tx.proposal.create({
      data: {
        planRequestId: planId,
        version,
        totalMinor: total,
        managementFeeMinor: fee,
        validUntil,
        message: input.message ?? null,
        createdByUserId: actorId,
        lines: {
          create: input.lines.map((l) => {
            const bps = plan.items.find((i) => i.id === l.planItemId)!.vendor.commissionBps!;
            const price = BigInt(l.priceMinor);
            return { planItemId: l.planItemId, priceMinor: price, commissionBps: bps, commissionMinor: commissionOf(price, bps) };
          }),
        },
      },
    });
    await setPlanStatus(tx, plan, "proposal_sent", actorId, `proposal v${version}`, plan.assignedCoordinatorId ? {} : { coordinator: { connect: { id: actorId } } });
  });
  await notify({ userId: plan.customerUserId, type: "plan.proposal_ready", payload: { planId, version } });
  await audit(actorId, "plan.proposal", "plan_request", planId, { version, totalMinor: total.toString() });
  return reload(planId);
}

export async function postTeamMessage(actorId: string, planId: string, body: string) {
  const plan = await load(planId);
  await prisma.planMessage.create({ data: { planRequestId: planId, authorUserId: actorId, fromTeam: true, body } });
  await notify({ userId: plan.customerUserId, type: "plan.message", payload: { planId } });
  return reload(planId);
}

export async function setEventManager(actorId: string, planId: string, userId: string) {
  if (!(await isTeamMember(userId))) throw new BadRequestError("The event manager must be a Mehflix team member.");
  const plan = await load(planId);
  if (plan.serviceLevel !== "managed") {
    throw new UnprocessableError("Event managers are for full-management plans. On a standard plan the customer deals with the vendors directly.");
  }
  await prisma.planRequest.update({ where: { id: planId }, data: { eventManagerUserId: userId } });
  await notify({ userId: plan.customerUserId, type: "plan.event_manager", payload: { planId } });
  await audit(actorId, "plan.event_manager", "plan_request", planId, { userId });
  return reload(planId);
}

/** The event happened: complete the plan and its bookings (opens reviews). */
export async function completePlan(actorId: string, planId: string) {
  const plan = await load(planId);
  if (plan.status === "completed") return reload(planId);
  const bookings = await prisma.booking.findMany({ where: { planItem: { planRequestId: planId }, deletedAt: null, status: "paid" } });
  await prisma.$transaction(async (tx) => {
    for (const b of bookings) {
      await tx.booking.update({ where: { id: b.id }, data: { status: "completed" } });
      await tx.bookingStateEvent.create({ data: { bookingId: b.id, fromStatus: "paid", toStatus: "completed", actorUserId: actorId, reason: "Event completed (Mehflix team)" } });
    }
    await setPlanStatus(tx, plan, "completed", actorId, "event completed", { completedAt: new Date() });
    await tx.event.update({ where: { id: plan.eventId }, data: { status: "completed" } });
  });
  for (const vendorId of new Set(bookings.map((b) => b.vendorId))) await recomputeVendorRanking(vendorId);
  await notify({ userId: plan.customerUserId, type: "plan.completed", payload: { planId } });
  await audit(actorId, "plan.complete", "plan_request", planId);
  return reload(planId);
}
