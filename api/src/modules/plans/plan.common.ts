import { Prisma } from "@prisma/client";
import type { PlanStatus } from "@prisma/client";
import { canTransition, PLAN_TRANSITIONS } from "@mehflix/shared";
import { prisma } from "../../config/prisma";
import { ConflictError, UnprocessableError } from "../../lib/errors";
import { notify } from "../../lib/notify";

export type Tx = Prisma.TransactionClient;

const PKT_OFFSET = "+05:00"; // Asia/Karachi, no DST

/** A local Asia/Karachi date + HH:MM as a UTC instant. */
export function pktInstant(date: string, time: string): Date {
  return new Date(`${date}T${time}:00${PKT_OFFSET}`);
}

/** Session start/end; an end at or before the start runs past midnight. */
export function sessionWindow(date: string, start: string, end: string): { startsAt: Date; endsAt: Date } {
  const startsAt = pktInstant(date, start);
  let endsAt = pktInstant(date, end);
  if (endsAt <= startsAt) endsAt = new Date(endsAt.getTime() + 24 * 3_600_000);
  return { startsAt, endsAt };
}

/** Move a plan to a new status, enforcing the lifecycle and recording history. */
export async function setPlanStatus(
  tx: Tx,
  plan: { id: string; status: PlanStatus },
  to: PlanStatus,
  actorUserId: string | null,
  reason?: string,
  extra: Prisma.PlanRequestUpdateInput = {},
) {
  if (!canTransition(PLAN_TRANSITIONS, plan.status, to)) {
    throw new UnprocessableError(`This plan can't move from ${plan.status.replace("_", " ")} to ${to.replace("_", " ")}.`);
  }
  // Compare-and-set: if another request moved the plan since it was read
  // (pay racing cancel, two accepts), this one loses instead of overwriting.
  const moved = await tx.planRequest.updateMany({ where: { id: plan.id, status: plan.status }, data: { status: to } });
  if (moved.count !== 1) throw new ConflictError("This plan was just updated. Refresh and try again.");
  if (Object.keys(extra).length > 0) await tx.planRequest.update({ where: { id: plan.id }, data: extra });
  await tx.planStatusEvent.create({
    data: { planRequestId: plan.id, fromStatus: plan.status, toStatus: to, actorUserId, reason: reason ?? null },
  });
}

export const ADVANCE_PERCENT_KEY = "protected_advance_percent";

export async function bookingAmountPercent(): Promise<number> {
  const setting = await prisma.platformSetting.findUnique({ where: { key: ADVANCE_PERCENT_KEY } });
  const pct = typeof setting?.value === "number" ? setting.value : 20;
  return Math.min(100, Math.max(0, pct));
}

/**
 * What Mehflix owes the vendor for a managed booking: the price minus the commission
 * snapshot. Bookings made before commissions existed fall back to the cost the team
 * recorded for the vendor.
 */
export function vendorPayoutOf(b: { agreedAmount: bigint; commissionMinor: bigint | null; legacyCost?: bigint | null }): bigint | null {
  if (b.commissionMinor !== null) return b.agreedAmount - b.commissionMinor;
  return b.legacyCost ?? null;
}

/** Mehflix's commission on a price, rounded down to the paisa (bps: 1250 = 12.5%). */
export function commissionOf(price: bigint, bps: number): bigint {
  return (price * BigInt(bps)) / 10_000n;
}

export const MANAGEMENT_FEE_KEY = "management_fee_minor";

/** The fixed full-management fee (paisa), or null when a super admin hasn't set one. */
export async function managementFeeMinor(): Promise<bigint | null> {
  const setting = await prisma.platformSetting.findUnique({ where: { key: MANAGEMENT_FEE_KEY } });
  const v = setting?.value;
  return typeof v === "number" && Number.isSafeInteger(v) && v >= 0 ? BigInt(v) : null;
}

/**
 * The advance for a proposal: the booking-amount percent of the vendor lines, plus the
 * whole management fee (it is Mehflix's own charge, paid up front).
 */
export function advanceOf(p: { totalMinor: bigint; managementFeeMinor: bigint }, pct: number): bigint {
  return percentOf(p.totalMinor - p.managementFeeMinor, pct) + p.managementFeeMinor;
}

/**
 * The vendor's share of the advance Mehflix collected for one booking: the advance
 * part of the line price minus Mehflix's commission, never below zero. Mehflix
 * transfers this to the vendor; the customer pays the rest of the price to the
 * vendor directly.
 */
export function advanceShareOf(price: bigint, commissionMinor: bigint, pct: number): bigint {
  const share = percentOf(price, pct) - commissionMinor;
  return share > 0n ? share : 0n;
}

/**
 * Contacts are exchanged only on standard plans, once the advance is paid, and only
 * on commission bookings: plans booked under the old no-contact terms keep them.
 */
export function contactsShared(serviceLevel: string | null | undefined, booking: { status: string; commissionMinor: bigint | null }): boolean {
  return serviceLevel === "standard" && booking.commissionMinor !== null && (booking.status === "paid" || booking.status === "completed");
}

export function percentOf(amount: bigint, pct: number): bigint {
  return (amount * BigInt(Math.round(pct * 100))) / 10_000n;
}

/** Team members (coordinators and super admins). */
export async function teamUserIds(): Promise<string[]> {
  const rows = await prisma.userRole.findMany({
    where: { role: { in: ["coordinator", "super_admin"] }, user: { status: "active" } },
    select: { userId: true },
  });
  return [...new Set(rows.map((r) => r.userId))];
}

/** Tell the assigned coordinator, or the whole team when nobody is assigned yet. */
export async function notifyTeam(plan: { id: string; assignedCoordinatorId: string | null }, type: string, payload: Record<string, unknown> = {}) {
  const ids = plan.assignedCoordinatorId ? [plan.assignedCoordinatorId] : await teamUserIds();
  await Promise.all(ids.map((userId) => notify({ userId, type, payload: { planId: plan.id, ...payload } })));
}

export async function isTeamMember(userId: string): Promise<boolean> {
  const n = await prisma.userRole.count({ where: { userId, role: { in: ["coordinator", "super_admin"] } } });
  return n > 0;
}

/** Plan cancellation rules: refund % of the booking amount by notice given. */
export async function planRefundRules() {
  const rules = await prisma.refundRule.findMany({ where: { trigger: "plan_cancel", isActive: true } });
  return rules
    .map((r) => {
      const meta = r.metadata && typeof r.metadata === "object" && !Array.isArray(r.metadata) ? (r.metadata as Record<string, unknown>) : {};
      return { code: r.code, label: r.label, refundPercent: r.refundPercent, minHoursBefore: Number(meta.minHoursBefore ?? 0) };
    })
    .sort((a, b) => b.minHoursBefore - a.minHoursBefore);
}

/** The rule that applies when cancelling `hoursBefore` the first session. */
export async function pickRefundRule(hoursBefore: number) {
  const rules = await planRefundRules();
  return rules.find((r) => hoursBefore >= r.minHoursBefore) ?? { code: "none", label: "No refund", refundPercent: 0, minHoursBefore: 0 };
}
