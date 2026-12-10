/**
 * Customer side of the managed marketplace.
 *
 * The customer builds a plan (vendors per day), submits it to the Mehflix team,
 * negotiates only with the team, accepts a proposal, pays the booking amount and
 * gets an event manager. Nothing here may expose a vendor's contact details, the
 * vendor's cost, or Mehflix's margin: every response is built by `toCustomerPlan`.
 */
import { Prisma } from "@prisma/client";
import type { PlanSubmit } from "@mehflix/shared";
import { prisma } from "../../config/prisma";
import { liveVendorWhere } from "../vendors/vendor.serialize";
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError, UnprocessableError } from "../../lib/errors";
import { notify } from "../../lib/notify";
import { audit } from "../../lib/audit";
import { getPaymentProvider } from "../../lib/payments/provider";
import { postLedger, serializePayment } from "../payments/payments.service";
import {
  advanceOf,
  advanceShareOf,
  bookingAmountPercent,
  contactsShared,
  notifyTeam,
  percentOf,
  pickRefundRule,
  planRefundRules,
  sessionWindow,
  setPlanStatus,
  type Tx,
} from "./plan.common";

// ---------------------------------------------------------------------------
// Loading and serialization
// ---------------------------------------------------------------------------

const customerPlanInclude = {
  event: {
    include: {
      type: { select: { code: true, name: true } },
      city: { select: { slug: true, name: true } },
      sessions: { orderBy: { startsAt: "asc" as const } },
      checklistItems: { orderBy: { createdAt: "asc" as const } },
    },
  },
  items: {
    orderBy: { createdAt: "asc" as const },
    include: {
      vendor: {
        select: {
          id: true, slug: true, businessName: true, ratingAvg: true, ratingCount: true, phone: true, owner: { select: { phone: true } },
          category: { select: { slug: true, name: true } },
          city: { select: { name: true } },
          media: { where: { isPublic: true }, orderBy: { sortOrder: "asc" as const }, take: 1, select: { storagePath: true } },
        },
      },
      package: { select: { id: true, name: true } },
      eventSession: { select: { id: true, name: true, startsAt: true } },
      bookings: {
        where: { deletedAt: null },
        select: { id: true, status: true, agreedAmount: true, commissionMinor: true, balanceReceivedAt: true, payout: { select: { amountMinor: true } } },
        take: 1,
      },
    },
  },
  proposals: { orderBy: { version: "desc" as const }, include: { lines: true } },
  messages: { orderBy: { createdAt: "asc" as const }, include: { author: { select: { profile: { select: { displayName: true } } } } } },
  statusEvents: { orderBy: { createdAt: "asc" as const } },
  payments: { orderBy: { createdAt: "desc" as const }, include: { refunds: true } },
  coordinator: { select: { profile: { select: { displayName: true } } } },
  eventManager: { select: { phone: true, email: true, profile: { select: { displayName: true } } } },
  platformReview: true,
} satisfies Prisma.PlanRequestInclude;

type CustomerPlan = Prisma.PlanRequestGetPayload<{ include: typeof customerPlanInclude }>;

const money = (v: bigint | null | undefined) => (v === null || v === undefined ? null : v.toString());

function vendorBalanceOf(
  serviceLevel: string,
  b: { status: string; agreedAmount: bigint; commissionMinor: bigint | null; balanceReceivedAt: Date | null; payout: { amountMinor: bigint } | null } | undefined,
) {
  if (!b || !b.payout || b.commissionMinor === null || !contactsShared(serviceLevel, b)) return null;
  return { amountMinor: (b.agreedAmount - b.commissionMinor - b.payout.amountMinor).toString(), receivedAt: b.balanceReceivedAt };
}

/**
 * What a customer may see about their plan. No cost or commission; vendor contact
 * details only on standard plans once the advance is paid.
 */
async function toCustomerPlan(p: CustomerPlan) {
  const pct = await bookingAmountPercent();
  const accepted = p.proposals.find((x) => x.status === "accepted") ?? null;
  const paid = p.payments.filter((x) => x.status === "succeeded" || x.status === "refunded").reduce((sum, x) => sum + x.amount, 0n);
  const refunded = p.payments.flatMap((x) => x.refunds).filter((r) => r.status === "succeeded").reduce((sum, r) => sum + r.amount, 0n);
  const bookingAmount = accepted ? advanceOf(accepted, pct) : null;
  const showManager = p.eventManager && (p.status === "accepted" || p.status === "booked" || p.status === "completed");

  return {
    id: p.id,
    status: p.status,
    serviceLevel: p.serviceLevel,
    submittedAt: p.submittedAt,
    bookedAt: p.bookedAt,
    completedAt: p.completedAt,
    cancelledAt: p.cancelledAt,
    notes: p.customerNotes,
    event: {
      id: p.event.id,
      title: p.event.title,
      type: p.event.type,
      city: p.event.city,
      guestCount: p.event.guestCount,
      budgetMinMinor: money(p.event.budgetMin),
      budgetMaxMinor: money(p.event.budgetMax),
      sessions: p.event.sessions.map((s) => ({ id: s.id, name: s.name, startsAt: s.startsAt, endsAt: s.endsAt, timezone: s.timezone })),
      checklist: p.event.checklistItems.map((c) => ({ id: c.id, label: c.label, kind: c.kind, isRequired: c.isRequired, completedAt: c.completedAt })),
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
        ratingAvg: Number(it.vendor.ratingAvg),
        ratingCount: it.vendor.ratingCount,
        category: it.vendor.category,
        city: it.vendor.city.name,
        image: it.vendor.media[0]?.storagePath ?? null,
      },
      package: it.package,
      session: it.eventSession ? { id: it.eventSession.id, name: it.eventSession.name, startsAt: it.eventSession.startsAt } : null,
      booking: it.bookings[0] ? { id: it.bookings[0].id, status: it.bookings[0].status } : null,
      /** Standard plans, once the advance is paid: talk to the vendor directly. */
      vendorContact:
        it.bookings[0] && contactsShared(p.serviceLevel, it.bookings[0])
          ? { businessName: it.vendor.businessName, phone: it.vendor.phone ?? it.vendor.owner.phone }
          : null,
      /** What is left to pay this vendor directly (standard plans with per-vendor commission). */
      vendorBalance: vendorBalanceOf(p.serviceLevel, it.bookings[0]),
    })),
    proposals: p.proposals.map((pr) => ({
      id: pr.id,
      version: pr.version,
      status: pr.status,
      totalMinor: pr.totalMinor.toString(),
      managementFeeMinor: pr.managementFeeMinor.toString(),
      currency: pr.currency,
      validUntil: pr.validUntil,
      message: pr.message,
      counterAmountMinor: money(pr.counterAmountMinor),
      counterMessage: pr.counterMessage,
      counteredAt: pr.counteredAt,
      acceptedAt: pr.acceptedAt,
      createdAt: pr.createdAt,
      lines: pr.lines.map((l) => ({ planItemId: l.planItemId, priceMinor: l.priceMinor.toString(), label: l.label })),
    })),
    payment: {
      bookingAmountPercent: pct,
      bookingAmountMinor: money(bookingAmount),
      paidMinor: paid.toString(),
      refundedMinor: refunded.toString(),
      // Standard plans: the balance is paid to each vendor directly. Full management:
      // settled through the Mehflix event manager.
      balancePaidTo: p.serviceLevel === "standard" ? "vendors" : "event_manager",
      // What is still owed on the agreed total after the booking amount.
      balanceMinor: accepted && p.status !== "cancelled" ? (accepted.totalMinor > paid - refunded ? accepted.totalMinor - (paid - refunded) : 0n).toString() : null,
      payments: p.payments.map((x) => serializePayment(x)),
    },
    messages: p.messages.map((m) => ({
      id: m.id,
      fromTeam: m.fromTeam,
      author: m.fromTeam ? "Mehflix team" : (m.author.profile?.displayName ?? "You"),
      body: m.body,
      createdAt: m.createdAt,
    })),
    timeline: p.statusEvents.map((e) => ({ from: e.fromStatus, to: e.toStatus, at: e.createdAt })),
    coordinator: p.coordinator ? { name: p.coordinator.profile?.displayName ?? "Mehflix team" } : null,
    eventManager: showManager
      ? { name: p.eventManager!.profile?.displayName ?? "Mehflix event manager", phone: p.eventManager!.phone, email: p.eventManager!.email }
      : null,
    platformReview: p.platformReview ? { rating: p.platformReview.rating, text: p.platformReview.text } : null,
  };
}

async function loadOwnPlan(userId: string, planId: string): Promise<CustomerPlan> {
  const plan = await prisma.planRequest.findUnique({ where: { id: planId }, include: customerPlanInclude });
  // Not-found for other people's plans too: never confirm that a plan exists.
  if (!plan || plan.customerUserId !== userId) throw new NotFoundError("Plan not found.");
  return plan;
}

async function reload(userId: string, planId: string) {
  return toCustomerPlan(await loadOwnPlan(userId, planId));
}

// ---------------------------------------------------------------------------
// Submit
// ---------------------------------------------------------------------------

function fmtDay(date: string) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export async function submitPlan(userId: string, roles: string[], input: PlanSubmit) {
  if (!roles.includes("customer")) {
    throw new ForbiddenError("Vendor and team accounts can't send plans. Sign in with a customer account.");
  }

  const existing = await prisma.planRequest.findUnique({
    where: { customerUserId_idempotencyKey: { customerUserId: userId, idempotencyKey: input.idempotencyKey } },
    select: { id: true },
  });
  if (existing) return reload(userId, existing.id);

  const [eventType, city] = await Promise.all([
    prisma.eventType.findFirst({
      where: { code: input.eventType, isActive: true, isLaunchEnabled: true },
      include: { checklistItems: { orderBy: { sortOrder: "asc" } } },
    }),
    prisma.city.findFirst({ where: { slug: input.citySlug, isActive: true, isLaunchEnabled: true } }),
  ]);
  if (!eventType) throw new BadRequestError("Choose an event type we currently offer.");
  if (!city) throw new BadRequestError("Mehflix isn't available in that city yet.");

  const vendorIds = [...new Set(input.items.map((i) => i.vendorId))];
  const vendors = await prisma.vendor.findMany({
    where: {
      id: { in: vendorIds },
      ...liveVendorWhere,
      category: { isActive: true, isLaunchEnabled: true },
    },
    select: { id: true, categoryId: true, businessName: true, packages: { where: { isActive: true, deletedAt: null }, select: { id: true } } },
  });
  const byId = new Map(vendors.map((v) => [v.id, v]));
  for (const item of input.items) {
    const v = byId.get(item.vendorId);
    if (!v) throw new BadRequestError("One of the vendors in your plan is no longer available. Remove it and try again.");
    if (item.packageId && !v.packages.some((p) => p.id === item.packageId)) {
      throw new BadRequestError(`That package is no longer offered by ${v.businessName}.`);
    }
  }

  const windows = input.sessions.map((s) => ({ ...s, ...sessionWindow(s.date, s.start, s.end) }));
  const dates = input.sessions.map((s) => s.date).sort();
  const firstDate = dates[0]!;
  const lastDate = dates[dates.length - 1]!;
  const title = input.title ?? `${eventType.name} · ${city.name} · ${fmtDay(firstDate)}`;

  let planId: string;
  try {
    planId = await prisma.$transaction(async (tx) => {
      const event = await tx.event.create({
        data: {
          customerUserId: userId,
          typeId: eventType.id,
          cityId: city.id,
          title,
          description: input.notes ?? null,
          status: "planning",
          guestCount: input.guestCount,
          budgetMin: input.budgetMinMinor !== undefined ? BigInt(input.budgetMinMinor) : null,
          budgetMax: input.budgetMaxMinor !== undefined ? BigInt(input.budgetMaxMinor) : null,
          startsOn: new Date(`${firstDate}T00:00:00Z`),
          endsOn: new Date(`${lastDate}T00:00:00Z`),
        },
      });

      const sessionIds = new Map<string, string>();
      for (const s of windows) {
        const created = await tx.eventSession.create({
          data: { eventId: event.id, name: s.name, startsAt: s.startsAt, endsAt: s.endsAt, cityId: city.id, guestCount: input.guestCount },
        });
        sessionIds.set(s.key, created.id);
      }
      const firstSessionId = sessionIds.get(windows[0]!.key)!;

      if (eventType.checklistItems.length > 0) {
        await tx.eventChecklistItem.createMany({
          data: eventType.checklistItems.map((c) => ({ eventId: event.id, sourceItemId: c.id, kind: c.kind, label: c.label, isRequired: c.isRequired })),
        });
      }

      const plan = await tx.planRequest.create({
        data: { eventId: event.id, customerUserId: userId, customerNotes: input.notes ?? null, idempotencyKey: input.idempotencyKey, serviceLevel: input.serviceLevel ?? "standard" },
      });
      await tx.planItem.createMany({
        data: input.items.map((item) => ({
          planRequestId: plan.id,
          vendorId: item.vendorId,
          packageId: item.packageId ?? null,
          categoryId: byId.get(item.vendorId)!.categoryId,
          eventSessionId: item.sessionKey ? sessionIds.get(item.sessionKey)! : firstSessionId,
          customerNotes: item.notes ?? null,
        })),
      });
      await tx.planStatusEvent.create({ data: { planRequestId: plan.id, fromStatus: null, toStatus: "submitted", actorUserId: userId } });
      return plan.id;
    });
  } catch (err) {
    // A concurrent retry with the same key won the race: return that plan.
    if ((err as { code?: string }).code === "P2002") {
      const winner = await prisma.planRequest.findUnique({
        where: { customerUserId_idempotencyKey: { customerUserId: userId, idempotencyKey: input.idempotencyKey } },
        select: { id: true },
      });
      if (winner) return reload(userId, winner.id);
    }
    throw err;
  }

  await notify({ userId, type: "plan.submitted", payload: { planId } });
  await notifyTeam({ id: planId, assignedCoordinatorId: null }, "team.plan_received");
  await audit(userId, "plan.submit", "plan_request", planId, { items: input.items.length, sessions: input.sessions.length });
  return reload(userId, planId);
}

// ---------------------------------------------------------------------------
// Read
// ---------------------------------------------------------------------------

export async function listMyPlans(userId: string) {
  const plans = await prisma.planRequest.findMany({
    where: { customerUserId: userId },
    orderBy: { submittedAt: "desc" },
    include: {
      event: { select: { id: true, title: true, guestCount: true, type: { select: { name: true } }, city: { select: { name: true } }, sessions: { orderBy: { startsAt: "asc" }, take: 1, select: { startsAt: true } } } },
      _count: { select: { items: true } },
      proposals: { orderBy: { version: "desc" }, take: 1, select: { totalMinor: true, status: true, validUntil: true } },
    },
  });
  return plans.map((p) => ({
    id: p.id,
    status: p.status,
    submittedAt: p.submittedAt,
    event: { id: p.event.id, title: p.event.title, type: p.event.type?.name ?? null, city: p.event.city?.name ?? null, guestCount: p.event.guestCount, startsAt: p.event.sessions[0]?.startsAt ?? null },
    itemCount: p._count.items,
    latestProposal: p.proposals[0] ? { totalMinor: p.proposals[0].totalMinor.toString(), status: p.proposals[0].status, validUntil: p.proposals[0].validUntil } : null,
  }));
}

export async function getMyPlan(userId: string, planId: string) {
  return reload(userId, planId);
}

// ---------------------------------------------------------------------------
// Conversation with the team
// ---------------------------------------------------------------------------

export async function postCustomerMessage(userId: string, planId: string, body: string) {
  const plan = await loadOwnPlan(userId, planId);
  if (plan.status === "cancelled") throw new UnprocessableError("This plan was cancelled.");
  await prisma.planMessage.create({ data: { planRequestId: planId, authorUserId: userId, fromTeam: false, body } });
  await notifyTeam(plan, "team.plan_message");
  return reload(userId, planId);
}

// ---------------------------------------------------------------------------
// Service level
// ---------------------------------------------------------------------------

/**
 * Standard or full management. Changeable until the customer accepts; an open proposal is
 * withdrawn (its price no longer fits) and the team sends a new one.
 */
export async function setServiceLevel(userId: string, planId: string, serviceLevel: "standard" | "managed") {
  const plan = await loadOwnPlan(userId, planId);
  if (plan.serviceLevel === serviceLevel) return reload(userId, planId);
  if (!["submitted", "in_review", "proposal_sent", "negotiating"].includes(plan.status)) {
    throw new UnprocessableError("The service level can't be changed after you accept a proposal.");
  }
  const reopen = plan.status === "proposal_sent" || plan.status === "negotiating";
  await prisma.$transaction(async (tx: Tx) => {
    if (reopen) {
      await tx.proposal.updateMany({ where: { planRequestId: planId, status: { in: ["sent", "countered"] } }, data: { status: "superseded" } });
      await setPlanStatus(tx, plan, "in_review", userId, `service level changed to ${serviceLevel}`, { serviceLevel });
    } else {
      await tx.planRequest.update({ where: { id: planId }, data: { serviceLevel } });
    }
  });
  await notifyTeam(plan, "team.plan_service_level", { serviceLevel });
  await audit(userId, "plan.service_level", "plan_request", planId, { from: plan.serviceLevel, to: serviceLevel });
  return reload(userId, planId);
}

// ---------------------------------------------------------------------------
// Proposals: accept (no counter-offers: Mehflix offers the direct price or lower)
// ---------------------------------------------------------------------------

function latestOpenProposal(plan: CustomerPlan, proposalId: string) {
  const proposal = plan.proposals.find((x) => x.id === proposalId);
  if (!proposal) throw new NotFoundError("Proposal not found.");
  const latest = plan.proposals[0];
  if (!latest || latest.id !== proposal.id) throw new UnprocessableError("A newer proposal replaced this one.");
  if (proposal.status !== "sent") throw new UnprocessableError("This proposal is no longer open.");
  if (proposal.validUntil && proposal.validUntil < new Date()) {
    throw new UnprocessableError("This proposal has expired. Ask our team for an updated one.");
  }
  return proposal;
}

export async function acceptProposal(userId: string, planId: string, proposalId: string) {
  const plan = await loadOwnPlan(userId, planId);
  const already = plan.proposals.find((x) => x.id === proposalId && x.status === "accepted");
  if (already) return reload(userId, planId); // idempotent
  const proposal = latestOpenProposal(plan, proposalId);
  await prisma.$transaction(async (tx) => {
    await tx.proposal.update({ where: { id: proposal.id }, data: { status: "accepted", acceptedAt: new Date() } });
    await setPlanStatus(tx, plan, "accepted", userId, `accepted proposal v${proposal.version}`);
  });
  await notify({ userId, type: "plan.accepted", payload: { planId } });
  await notifyTeam(plan, "team.plan_accepted", { proposalId });
  await audit(userId, "plan.accept", "proposal", proposal.id, { totalMinor: proposal.totalMinor.toString() });
  return reload(userId, planId);
}

// ---------------------------------------------------------------------------
// Booking amount: pay, then the vendors are booked
// ---------------------------------------------------------------------------

function isOverlap(err: unknown) {
  const text = err instanceof Error ? err.message : String(err);
  return text.includes("bookings_no_overlap") || text.includes("23P01");
}

/**
 * Pay the booking amount for the accepted proposal. In one transaction this records
 * the payment, posts the ledger, books every vendor in the proposal (bookings start
 * as `paid`, agreed amount = the Mehflix price for that line) and marks the plan booked.
 */
export async function payBookingAmount(userId: string, planId: string, idempotencyKey: string) {
  const replay = await prisma.payment.findUnique({ where: { idempotencyKey } });
  if (replay) {
    if (replay.planRequestId !== planId) throw new ConflictError("This payment key was already used.");
    return reload(userId, planId);
  }

  const plan = await loadOwnPlan(userId, planId);
  if (plan.status === "booked" || plan.status === "completed") return reload(userId, planId);
  if (plan.status !== "accepted") throw new UnprocessableError("Accept a proposal before paying the booking amount.");

  const proposal = plan.proposals.find((x) => x.status === "accepted");
  if (!proposal) throw new UnprocessableError("Accept a proposal before paying the booking amount.");
  const pct = await bookingAmountPercent();
  const amount = advanceOf(proposal, pct);
  if (amount <= 0n) throw new BadRequestError("Nothing is due for this plan.");

  const items = await prisma.planItem.findMany({
    where: { id: { in: proposal.lines.map((l) => l.planItemId) }, planRequestId: planId },
    include: { eventSession: true, vendor: { select: { businessName: true, ownerUserId: true } } },
  });
  const firstSession = plan.event.sessions[0];
  if (!firstSession) throw new UnprocessableError("This plan has no event days.");
  const priceOf = new Map(proposal.lines.map((l) => [l.planItemId, l.priceMinor]));
  const lineOf = new Map(proposal.lines.map((l) => [l.planItemId, l]));

  // Check before charging so a vendor who became busy never leads to a charge.
  for (const it of items) {
    const s = it.eventSession ?? firstSession;
    const clash = await prisma.booking.findFirst({
      where: { vendorId: it.vendorId, deletedAt: null, status: { in: ["accepted", "paid", "completed"] }, startAt: { lt: s.endsAt }, endAt: { gt: s.startsAt } },
      select: { id: true },
    });
    if (clash) throw new ConflictError(`${it.vendor.businessName} is no longer free at that time. Our team will contact you with an alternative.`);
  }

  const charge = await getPaymentProvider().charge({ reference: `plan_${planId}`, amount, currency: proposal.currency, kind: "deposit" });
  if (charge.status !== "succeeded") throw new UnprocessableError("The payment could not be completed. Please try again.");

  try {
    await prisma.$transaction(async (tx: Tx) => {
      // Claim the plan first: a concurrent payment waits on this row lock and then
      // fails the status check cleanly, instead of deadlocking on booking inserts.
      await setPlanStatus(tx, plan, "booked", userId, `${charge.provider} booking amount`, { bookedAt: new Date() });
      const payment = await tx.payment.create({
        data: {
          planRequestId: planId,
          provider: charge.provider,
          providerRef: charge.providerRef,
          kind: "deposit",
          amount,
          currency: proposal.currency,
          status: "succeeded",
          idempotencyKey,
        },
      });
      await postLedger(tx, { planRequestId: planId, paymentId: payment.id, amount, currency: payment.currency, account: "customer_advance", direction: "debit" });
      // Proposals sent before per-vendor commission keep the old single escrow line.
      const split = proposal.lines.every((l) => l.commissionMinor !== null);
      if (!split) await postLedger(tx, { planRequestId: planId, paymentId: payment.id, amount, currency: payment.currency, account: "platform_escrow", direction: "credit" });
      let vendorShares = 0n;

      for (const it of items) {
        const s = it.eventSession ?? firstSession;
        const booking = await tx.booking.create({
          data: {
            customerUserId: plan.customerUserId,
            vendorId: it.vendorId,
            eventSessionId: s.id,
            packageId: it.packageId,
            planItemId: it.id,
            startAt: s.startsAt,
            endAt: s.endsAt,
            timezone: s.timezone,
            status: "paid",
            agreedAmount: priceOf.get(it.id) ?? 0n,
            commissionBps: lineOf.get(it.id)?.commissionBps ?? null,
            commissionMinor: lineOf.get(it.id)?.commissionMinor ?? null,
            currency: proposal.currency,
            depositAmount: 0n,
          },
        });
        await tx.bookingStateEvent.create({
          data: { bookingId: booking.id, fromStatus: null, toStatus: "paid", actorUserId: userId, reason: "Booked by Mehflix for a customer plan" },
        });
        if (split) {
          const share = advanceShareOf(booking.agreedAmount, booking.commissionMinor ?? 0n, pct);
          vendorShares += share;
          await postLedger(tx, { bookingId: booking.id, paymentId: payment.id, amount: share, currency: payment.currency, account: "vendor_payable", direction: "credit" });
          await tx.vendorPayout.create({ data: { bookingId: booking.id, vendorId: booking.vendorId, amountMinor: share, currency: payment.currency } });
        }
      }
      if (split) {
        // What is left after vendor shares and the fee is Mehflix's commission
        // (including any paisa lost to rounding the per-line advance).
        const fee = proposal.managementFeeMinor;
        if (fee > 0n) await postLedger(tx, { planRequestId: planId, paymentId: payment.id, amount: fee, currency: payment.currency, account: "management_fee", direction: "credit" });
        const commission = amount - fee - vendorShares;
        if (commission < 0n) throw new Error("Advance split went negative");
        await postLedger(tx, { planRequestId: planId, paymentId: payment.id, amount: commission, currency: payment.currency, account: "mehflix_commission", direction: "credit" });
      }
      await tx.event.update({ where: { id: plan.eventId }, data: { status: "booked" } });
    });
  } catch (err) {
    // Stub provider: nothing was really charged. With a real gateway this path
    // must void/refund the charge (authorize-then-capture).
    if (isOverlap(err)) throw new ConflictError("One of the vendors was just booked by someone else. Our team will contact you.");
    if ((err as { code?: string }).code === "P2002") return reload(userId, planId);
    throw err;
  }

  await notify({ userId, type: "plan.booked", payload: { planId } });
  await notifyTeam(plan, "team.plan_paid");
  await Promise.all(items.map((it) => notify({ userId: it.vendor.ownerUserId, type: "booking.from_mehflix", payload: { planItemId: it.id } })));
  await audit(userId, "plan.pay", "plan_request", planId, { amount: amount.toString(), provider: charge.provider });
  return reload(userId, planId);
}

// ---------------------------------------------------------------------------
// Cancel
// ---------------------------------------------------------------------------

/**
 * Pending vendor payouts of a booked plan. A plan paid under per-vendor commission
 * has one per booking; older plans have none and use the whole-payment refund.
 */
async function openPayouts(db: Tx | typeof prisma, planId: string) {
  return db.vendorPayout.findMany({
    where: { status: "pending", booking: { planItem: { planRequestId: planId }, deletedAt: null } },
    orderBy: { createdAt: "asc" },
  });
}

/**
 * The refund for cancelling now. Under per-vendor commission only the vendors'
 * share of the advance is refundable (by the refund rule); Mehflix's booking
 * service (commission and management fee) is not.
 */
function refundSplit(paid: { amount: bigint }[], payouts: { id: string; amountMinor: bigint }[], hasSplit: boolean, refundPercent: number) {
  if (!hasSplit) {
    const total = paid.reduce((s, x) => s + x.amount, 0n);
    return { refundMinor: percentOf(total, refundPercent), perPayout: [] as { id: string; refund: bigint }[] };
  }
  const perPayout = payouts.map((p) => ({ id: p.id, refund: percentOf(p.amountMinor, refundPercent) }));
  return { refundMinor: perPayout.reduce((s, x) => s + x.refund, 0n), perPayout };
}

async function planHasSplit(db: Tx | typeof prisma, planId: string) {
  const n = await db.ledgerEntry.count({ where: { planRequestId: planId, account: "mehflix_commission" } });
  return n > 0;
}

export async function cancelPlan(userId: string, planId: string, reason?: string) {
  const plan = await loadOwnPlan(userId, planId);
  if (plan.status === "cancelled") return reload(userId, planId);
  if (plan.status === "completed") throw new UnprocessableError("A completed event can't be cancelled.");

  const firstStart = plan.event.sessions[0]?.startsAt ?? new Date();
  const hoursBefore = (firstStart.getTime() - Date.now()) / 3_600_000;
  const rule = await pickRefundRule(hoursBefore);

  await prisma.$transaction(async (tx: Tx) => {
    // Claim the plan first so two cancels (or a cancel racing a payment) can't both refund.
    await setPlanStatus(tx, plan, "cancelled", userId, reason, { cancelledAt: new Date(), cancelReason: reason ?? null });
    const paid = await tx.payment.findMany({ where: { planRequestId: planId, status: "succeeded" }, orderBy: { createdAt: "asc" } });
    const hasSplit = await planHasSplit(tx, planId);

    if (hasSplit) {
      const payment = paid[0];
      const payouts = await openPayouts(tx, planId);
      const { refundMinor, perPayout } = refundSplit(paid, payouts, true, rule.refundPercent);
      for (const p of payouts) {
        const refund = perPayout.find((x) => x.id === p.id)?.refund ?? 0n;
        const left = p.amountMinor - refund;
        await tx.vendorPayout.update({ where: { id: p.id }, data: { amountMinor: left, status: left > 0n ? "pending" : "cancelled" } });
        if (refund > 0n && payment) {
          await postLedger(tx, { bookingId: p.bookingId, paymentId: payment.id, amount: refund, currency: payment.currency, account: "vendor_payable", direction: "debit" });
          await postLedger(tx, { bookingId: p.bookingId, paymentId: payment.id, amount: refund, currency: payment.currency, account: "customer_advance", direction: "credit" });
        }
      }
      if (refundMinor > 0n && payment) {
        const refund = await tx.refund.create({
          data: { paymentId: payment.id, planRequestId: planId, amount: refundMinor, currency: payment.currency, status: "succeeded", reason: `Cancelled · ${rule.label}` },
        });
        await audit(userId, "plan.refund", "refund", refund.id, { amount: refundMinor.toString() });
      }
    } else {
      for (const payment of paid) {
        const refundable = percentOf(payment.amount, rule.refundPercent);
        if (refundable > 0n) {
          const refund = await tx.refund.create({
            data: { paymentId: payment.id, planRequestId: planId, amount: refundable, currency: payment.currency, status: "succeeded", reason: `Cancelled · ${rule.label}` },
          });
          await postLedger(tx, { planRequestId: planId, paymentId: payment.id, amount: refundable, currency: payment.currency, account: "platform_escrow", direction: "debit" });
          await postLedger(tx, { planRequestId: planId, paymentId: payment.id, amount: refundable, currency: payment.currency, account: "customer_advance", direction: "credit" });
          if (refundable >= payment.amount) await tx.payment.update({ where: { id: payment.id }, data: { status: "refunded" } });
          await audit(userId, "plan.refund", "refund", refund.id, { amount: refundable.toString() });
        }
        const kept = payment.amount - refundable;
        if (kept > 0n) {
          // Kept to cover vendors for a late cancellation (split decided by the team).
          await postLedger(tx, { planRequestId: planId, paymentId: payment.id, amount: kept, currency: payment.currency, account: "platform_escrow", direction: "debit" });
          await postLedger(tx, { planRequestId: planId, paymentId: payment.id, amount: kept, currency: payment.currency, account: "cancellation_retained", direction: "credit" });
        }
      }
    }

    const bookings = await tx.booking.findMany({ where: { planItem: { planRequestId: planId }, deletedAt: null, status: { in: ["accepted", "paid"] } } });
    for (const b of bookings) {
      await tx.booking.update({ where: { id: b.id }, data: { status: "cancelled" } });
      await tx.bookingStateEvent.create({ data: { bookingId: b.id, fromStatus: b.status, toStatus: "cancelled", actorUserId: userId, reason: "Customer cancelled the plan" } });
    }
    await tx.proposal.updateMany({ where: { planRequestId: planId, status: { in: ["sent", "countered"] } }, data: { status: "superseded" } });
    await tx.event.update({ where: { id: plan.eventId }, data: { status: "cancelled" } });
  });

  await notifyTeam(plan, "team.plan_cancelled", { refundPercent: rule.refundPercent });
  await audit(userId, "plan.cancel", "plan_request", planId, { rule: rule.code, hoursBefore: Math.round(hoursBefore) });
  return reload(userId, planId);
}

/** What cancelling now would refund (shown before the customer confirms). */
export async function cancellationQuote(userId: string, planId: string) {
  const plan = await loadOwnPlan(userId, planId);
  const paidRows = plan.payments.filter((x) => x.status === "succeeded");
  const paid = paidRows.reduce((s, x) => s + x.amount, 0n);
  const firstStart = plan.event.sessions[0]?.startsAt ?? new Date();
  const hoursBefore = (firstStart.getTime() - Date.now()) / 3_600_000;
  const rule = await pickRefundRule(hoursBefore);
  const hasSplit = await planHasSplit(prisma, planId);
  const payouts = hasSplit ? await openPayouts(prisma, planId) : [];
  const { refundMinor } = refundSplit(paidRows, payouts, hasSplit, rule.refundPercent);
  return {
    paidMinor: paid.toString(),
    refundPercent: rule.refundPercent,
    refundMinor: refundMinor.toString(),
    // True when Mehflix's booking service (commission and any management fee) is not refundable.
    serviceNonRefundable: hasSplit,
    rule: rule.label,
    rules: await planRefundRules(),
  };
}

// ---------------------------------------------------------------------------
// Rate Mehflix
// ---------------------------------------------------------------------------

export async function reviewMehflix(userId: string, planId: string, input: { rating: number; text?: string }) {
  const plan = await loadOwnPlan(userId, planId);
  if (plan.status !== "completed") throw new UnprocessableError("You can rate Mehflix after your event.");
  if (plan.platformReview) throw new ConflictError("You already rated this event.");
  await prisma.platformReview.create({ data: { planRequestId: planId, customerUserId: userId, rating: input.rating, text: input.text ?? null } });
  return reload(userId, planId);
}
