/**
 * Vendor payouts. When a customer pays the advance on a plan, each booked vendor
 * gets a payout: their share of the advance minus Mehflix's commission. Mehflix
 * sends it by bank transfer and a super admin marks it paid with the transfer
 * reference. The rest of the price the customer pays the vendor directly; the
 * vendor confirms that with "balance received".
 */
import { prisma } from "../../config/prisma";
import { audit } from "../../lib/audit";
import { notify } from "../../lib/notify";
import { NotFoundError, UnprocessableError, ConflictError } from "../../lib/errors";
import { postLedger } from "../payments/payments.service";
import type { Tx } from "../plans/plan.common";

const payoutInclude = {
  booking: {
    select: {
      id: true,
      status: true,
      startAt: true,
      agreedAmount: true,
      commissionMinor: true,
      balanceReceivedAt: true,
      planItem: { select: { planRequestId: true } },
      vendor: {
        select: {
          id: true,
          businessName: true,
          ownerUserId: true,
          payoutBankName: true,
          payoutAccountTitle: true,
          payoutIban: true,
        },
      },
    },
  },
} as const;

type PayoutRow = NonNullable<Awaited<ReturnType<typeof loadPayout>>>;

function loadPayout(id: string) {
  return prisma.vendorPayout.findUnique({ where: { id }, include: payoutInclude });
}

function adminView(p: PayoutRow) {
  const v = p.booking.vendor;
  return {
    id: p.id,
    bookingId: p.bookingId,
    planId: p.booking.planItem?.planRequestId ?? null,
    vendor: { id: v.id, businessName: v.businessName },
    bankAccount: v.payoutIban ? { bankName: v.payoutBankName, accountTitle: v.payoutAccountTitle, iban: v.payoutIban } : null,
    eventStartsAt: p.booking.startAt,
    bookingStatus: p.booking.status,
    amountMinor: p.amountMinor.toString(),
    currency: p.currency,
    status: p.status,
    reference: p.reference,
    paidAt: p.paidAt,
    createdAt: p.createdAt,
  };
}

export async function listPayouts(status: "pending" | "paid" | "cancelled" | "all") {
  const rows = await prisma.vendorPayout.findMany({
    where: status === "all" ? {} : { status },
    include: payoutInclude,
    orderBy: [{ booking: { startAt: "asc" } }, { createdAt: "asc" }],
    take: 500,
  });
  return rows.map(adminView);
}

export async function markPayoutPaid(actorUserId: string, payoutId: string, reference: string) {
  const payout = await loadPayout(payoutId);
  if (!payout) throw new NotFoundError("Payout not found.");
  if (payout.status !== "pending") throw new UnprocessableError(`This payout is already ${payout.status}.`);
  if (payout.amountMinor <= 0n) throw new UnprocessableError("Nothing is owed on this payout.");

  await prisma.$transaction(async (tx: Tx) => {
    // Compare-and-set so two admins can't both record the same transfer.
    const moved = await tx.vendorPayout.updateMany({
      where: { id: payoutId, status: "pending" },
      data: { status: "paid", reference, paidAt: new Date(), paidByUserId: actorUserId },
    });
    if (moved.count !== 1) throw new ConflictError("This payout was just updated. Refresh and try again.");
    await postLedger(tx, { bookingId: payout.bookingId, paymentId: null, amount: payout.amountMinor, currency: payout.currency, account: "vendor_payable", direction: "debit" });
    await postLedger(tx, { bookingId: payout.bookingId, paymentId: null, amount: payout.amountMinor, currency: payout.currency, account: "vendor_paid_out", direction: "credit" });
  });

  await audit(actorUserId, "payout.paid", "vendor_payout", payoutId, { amount: payout.amountMinor.toString(), reference });
  await notify({ userId: payout.booking.vendor.ownerUserId, type: "payout.paid", payload: { payoutId, bookingId: payout.bookingId, amountMinor: payout.amountMinor.toString() } });
  return adminView((await loadPayout(payoutId))!);
}

// ---------------------------------------------------------------------------
// Vendor side
// ---------------------------------------------------------------------------

async function myVendor(userId: string) {
  const vendor = await prisma.vendor.findFirst({
    where: { ownerUserId: userId, deletedAt: null },
    orderBy: { createdAt: "asc" },
    select: { id: true, payoutBankName: true, payoutAccountTitle: true, payoutIban: true, payoutAccountSetAt: true },
  });
  if (!vendor) throw new NotFoundError("Vendor profile not found.");
  return vendor;
}

function accountView(v: Awaited<ReturnType<typeof myVendor>>) {
  return {
    bankName: v.payoutBankName,
    accountTitle: v.payoutAccountTitle,
    iban: v.payoutIban,
    setAt: v.payoutAccountSetAt,
  };
}

export async function getPayoutAccount(userId: string) {
  return accountView(await myVendor(userId));
}

export async function setPayoutAccount(userId: string, input: { bankName: string; accountTitle: string; iban: string }) {
  const vendor = await myVendor(userId);
  // One bank account per owner: it applies to every vendor profile they run.
  await prisma.vendor.updateMany({
    where: { ownerUserId: userId, deletedAt: null },
    data: { payoutBankName: input.bankName, payoutAccountTitle: input.accountTitle, payoutIban: input.iban, payoutAccountSetAt: new Date() },
  });
  const updated = await myVendor(userId);
  // The IBAN itself stays out of the audit log; the change is what matters.
  await audit(userId, "vendor.payout_account", "vendor", vendor.id, { bankName: input.bankName, ibanLast4: input.iban.slice(-4) });
  return accountView(updated);
}

export async function listMyPayouts(userId: string) {
  const rows = await prisma.vendorPayout.findMany({
    where: { booking: { vendor: { ownerUserId: userId } } },
    include: { booking: { select: { id: true, startAt: true, status: true } } },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((p) => ({
    id: p.id,
    bookingId: p.bookingId,
    eventStartsAt: p.booking.startAt,
    bookingStatus: p.booking.status,
    amountMinor: p.amountMinor.toString(),
    currency: p.currency,
    status: p.status,
    reference: p.reference,
    paidAt: p.paidAt,
  }));
}

/** The vendor confirms the customer paid them the rest of the price directly. */
export async function markBalanceReceived(userId: string, bookingId: string) {
  const booking = await prisma.booking.findFirst({
    where: { id: bookingId, deletedAt: null, planItemId: { not: null }, vendor: { ownerUserId: userId, deletedAt: null } },
    select: { id: true, status: true, balanceReceivedAt: true },
  });
  if (!booking) throw new NotFoundError("Booking not found.");
  if (booking.status !== "paid" && booking.status !== "completed") throw new UnprocessableError("Only a booked event can be marked as paid in full.");
  if (booking.balanceReceivedAt) return { bookingId, balanceReceivedAt: booking.balanceReceivedAt };
  const updated = await prisma.booking.update({ where: { id: bookingId }, data: { balanceReceivedAt: new Date() }, select: { balanceReceivedAt: true } });
  await audit(userId, "booking.balance_received", "booking", bookingId, {});
  return { bookingId, balanceReceivedAt: updated.balanceReceivedAt };
}
