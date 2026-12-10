import { Prisma } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { BadRequestError, ForbiddenError, NotFoundError, UnprocessableError } from "../../lib/errors";
import { notify } from "../../lib/notify";
import { audit } from "../../lib/audit";
import { getPaymentProvider } from "../../lib/payments/provider";

type Tx = Prisma.TransactionClient;

export function serializePayment(p: {
  id: string;
  bookingId: string | null;
  planRequestId?: string | null;
  provider: string;
  providerRef: string | null;
  kind: string;
  amount: bigint;
  currency: string;
  status: string;
  createdAt: Date;
}) {
  return {
    id: p.id,
    bookingId: p.bookingId,
    planRequestId: p.planRequestId ?? null,
    provider: p.provider,
    providerRef: p.providerRef,
    kind: p.kind,
    amount: p.amount.toString(),
    currency: p.currency,
    status: p.status,
    createdAt: p.createdAt,
  };
}

async function loadBookingParticipants(bookingId: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { vendor: { select: { ownerUserId: true, businessName: true } } },
  });
  if (!booking || booking.deletedAt) throw new NotFoundError("Booking not found.");
  return booking;
}

/** A ledger line belongs to exactly one booking or one plan (DB CHECK). */
export type LedgerOwner = { bookingId: string; planRequestId?: undefined } | { planRequestId: string; bookingId?: undefined };

export async function postLedger(
  tx: Tx,
  entry: LedgerOwner & { paymentId: string | null; amount: bigint; currency: string; account: string; direction: "debit" | "credit" },
) {
  await tx.ledgerEntry.create({
    data: {
      bookingId: entry.bookingId ?? null,
      planRequestId: entry.planRequestId ?? null,
      paymentId: entry.paymentId,
      account: entry.account,
      direction: entry.direction,
      amount: entry.amount,
      currency: entry.currency,
    },
  });
}

export async function listBookingPayments(userId: string, bookingId: string) {
  const booking = await loadBookingParticipants(bookingId);
  const isCustomer = booking.customerUserId === userId;
  const isVendor = booking.vendor.ownerUserId === userId;
  if (!isCustomer && !isVendor) throw new ForbiddenError();

  const payments = await prisma.payment.findMany({
    where: { bookingId },
    include: { refunds: true },
    orderBy: { createdAt: "desc" },
  });

  return payments.map((p) => ({
    ...serializePayment(p),
    refunds: p.refunds.map((r) => ({
      id: r.id,
      amount: r.amount.toString(),
      currency: r.currency,
      status: r.status,
      reason: r.reason,
      createdAt: r.createdAt,
    })),
  }));
}

export async function payDeposit(userId: string, bookingId: string, input: { idempotencyKey?: string }) {
  const booking = await loadBookingParticipants(bookingId);
  if (booking.customerUserId !== userId) throw new ForbiddenError("Only the customer can pay for this booking.");
  // Managed bookings are paid once, through the plan's booking amount (POST /api/plans/:id/pay).
  if (booking.planItemId) throw new ForbiddenError("This booking is paid through your plan. Open your plan to pay.");

  if (input.idempotencyKey) {
    const existing = await prisma.payment.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
    if (existing) return serializePayment(existing);
  }

  const alreadyPaid = await prisma.payment.findFirst({
    where: { bookingId, kind: "deposit", status: "succeeded" },
  });
  if (alreadyPaid) return serializePayment(alreadyPaid);

  if (booking.status !== "accepted") {
    throw new UnprocessableError("The booking must be accepted before the deposit can be paid.");
  }
  if (booking.depositAmount <= 0n) throw new BadRequestError("This booking has no deposit due.");

  const provider = getPaymentProvider();
  const charge = await provider.charge({
    reference: bookingId,
    amount: booking.depositAmount,
    currency: booking.currency,
    kind: "deposit",
  });
  if (charge.status !== "succeeded") {
    throw new UnprocessableError("The payment could not be completed. Please retry.");
  }

  const payment = await prisma.$transaction(async (tx) => {
    const created = await tx.payment.create({
      data: {
        bookingId,
        provider: charge.provider,
        providerRef: charge.providerRef,
        kind: "deposit",
        amount: booking.depositAmount,
        currency: booking.currency,
        status: charge.status,
        idempotencyKey: input.idempotencyKey ?? null,
      },
    });

    await postLedger(tx, { bookingId, paymentId: created.id, amount: created.amount, currency: created.currency, account: "customer_advance", direction: "debit" });
    await postLedger(tx, { bookingId, paymentId: created.id, amount: created.amount, currency: created.currency, account: "platform_escrow", direction: "credit" });

    await tx.booking.update({ where: { id: bookingId }, data: { status: "paid" } });
    await tx.bookingStateEvent.create({
      data: { bookingId, fromStatus: "accepted", toStatus: "paid", actorUserId: userId, reason: `${charge.provider} deposit` },
    });

    return created;
  });

  await notify({ userId: booking.customerUserId, type: "payment.deposit_succeeded", payload: { bookingId, paymentId: payment.id } });
  await notify({ userId: booking.vendor.ownerUserId, type: "booking.paid", payload: { bookingId, paymentId: payment.id } });
  await audit(userId, "payment.deposit", "payment", payment.id, { bookingId, amount: payment.amount.toString() });

  return serializePayment(payment);
}

export async function refundPayment(
  actorUserId: string,
  paymentId: string,
  input: { amount: number; reason?: string; idempotencyKey?: string },
) {
  if (input.idempotencyKey) {
    const existing = await prisma.refund.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
    if (existing) {
      return { id: existing.id, amount: existing.amount.toString(), status: existing.status };
    }
  }

  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) throw new NotFoundError("Payment not found.");
  if (payment.status !== "succeeded" && payment.status !== "refunded") {
    throw new UnprocessableError("Only a succeeded payment can be refunded.");
  }

  const refunded = await prisma.refund.aggregate({ where: { paymentId, status: "succeeded" }, _sum: { amount: true } });
  const alreadyRefunded = refunded._sum.amount ?? 0n;
  const requested = BigInt(input.amount);
  if (requested <= 0n) throw new BadRequestError("Refund amount must be positive.");
  if (alreadyRefunded + requested > payment.amount) {
    throw new BadRequestError("Refund exceeds the refundable amount.");
  }

  const owner: LedgerOwner = payment.bookingId
    ? { bookingId: payment.bookingId }
    : { planRequestId: payment.planRequestId! };

  const refund = await prisma.$transaction(async (tx) => {
    const created = await tx.refund.create({
      data: {
        paymentId,
        bookingId: owner.bookingId ?? null,
        planRequestId: owner.planRequestId ?? null,
        amount: requested,
        currency: payment.currency,
        status: "succeeded",
        reason: input.reason ?? null,
        idempotencyKey: input.idempotencyKey ?? null,
      },
    });

    await postLedger(tx, { ...owner, paymentId, amount: requested, currency: payment.currency, account: "platform_escrow", direction: "debit" });
    await postLedger(tx, { ...owner, paymentId, amount: requested, currency: payment.currency, account: "customer_advance", direction: "credit" });

    if (alreadyRefunded + requested >= payment.amount) {
      await tx.payment.update({ where: { id: paymentId }, data: { status: "refunded" } });
    }

    return created;
  });

  if (payment.bookingId) {
    const booking = await prisma.booking.findUnique({ where: { id: payment.bookingId } });
    if (booking) {
      await notify({ userId: booking.customerUserId, type: "payment.refunded", payload: { bookingId: booking.id, refundId: refund.id } });
    }
  } else if (payment.planRequestId) {
    const plan = await prisma.planRequest.findUnique({ where: { id: payment.planRequestId } });
    if (plan) {
      await notify({ userId: plan.customerUserId, type: "payment.refunded", payload: { planId: plan.id, refundId: refund.id } });
    }
  }
  await audit(actorUserId, "payment.refund", "refund", refund.id, { paymentId, amount: refund.amount.toString() });

  return { id: refund.id, amount: refund.amount.toString(), status: refund.status };
}
