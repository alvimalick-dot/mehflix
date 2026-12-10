import { Prisma } from "@prisma/client";
import { contactsShared, vendorPayoutOf } from "../plans/plan.common";
import type { VendorRequestResponse } from "@mehflix/shared";
import { prisma } from "../../config/prisma";
import { audit } from "../../lib/audit";
import { NotFoundError, UnprocessableError } from "../../lib/errors";
import { notifyTeam } from "../plans/plan.common";

const requestInclude = {
  plan: {
    select: {
      id: true,
      status: true,
      assignedCoordinatorId: true,
      event: {
        select: {
          type: { select: { code: true, name: true } },
          city: { select: { name: true } },
          guestCount: true,
          customer: { select: { profile: { select: { displayName: true } } } },
        },
      },
      coordinator: { select: { profile: { select: { displayName: true } } } },
    },
  },
  eventSession: {
    select: {
      id: true,
      name: true,
      startsAt: true,
      endsAt: true,
      guestCount: true,
      city: { select: { name: true } },
    },
  },
  package: { select: { id: true, name: true } },
  cost: { select: { vendorCostMinor: true } },
} satisfies Prisma.PlanItemInclude;

type VendorRequestItem = Prisma.PlanItemGetPayload<{ include: typeof requestInclude }>;

const bookingInclude = {
  eventSession: {
    select: {
      name: true,
      startsAt: true,
      endsAt: true,
      guestCount: true,
      city: { select: { name: true } },
      event: {
        select: {
          type: { select: { code: true, name: true } },
          city: { select: { name: true } },
          guestCount: true,
          customer: { select: { phone: true, profile: { select: { displayName: true } } } },
          plan: {
            select: {
              serviceLevel: true,
              eventManager: {
                select: {
                  phone: true,
                  profile: { select: { displayName: true } },
                },
              },
            },
          },
        },
      },
    },
  },
  package: { select: { id: true, name: true } },
  planItem: { select: { cost: { select: { vendorCostMinor: true } } } },
  payout: { select: { amountMinor: true, status: true, reference: true, paidAt: true } },
} satisfies Prisma.BookingInclude;

type VendorManagedBooking = Prisma.BookingGetPayload<{ include: typeof bookingInclude }>;

function firstName(displayName: string | null | undefined): string | null {
  const first = displayName?.trim().split(/\s+/)[0];
  return first || null;
}

function itemView(item: VendorRequestItem) {
  const event = item.plan.event;
  return {
    itemId: item.id,
    planId: item.plan.id,
    eventType: event.type ? { code: event.type.code, name: event.type.name } : null,
    session: item.eventSession
      ? {
          id: item.eventSession.id,
          name: item.eventSession.name,
          startsAt: item.eventSession.startsAt,
          endsAt: item.eventSession.endsAt,
        }
      : null,
    city: item.eventSession?.city?.name ?? event.city?.name ?? null,
    guestCount: item.eventSession?.guestCount ?? event.guestCount,
    customerFirstName: firstName(event.customer.profile?.displayName),
    customerNotes: item.customerNotes,
    package: item.package,
    vendorStatus: item.vendorStatus,
    vendorCostMinor: item.cost?.vendorCostMinor.toString() ?? null,
    planStatus: item.plan.status,
  };
}

function bookingView(booking: VendorManagedBooking) {
  const session = booking.eventSession;
  const event = session.event;
  const manager = event.plan?.eventManager;
  return {
    id: booking.id,
    startsAt: booking.startAt,
    endsAt: booking.endAt,
    eventType: event.type ? { code: event.type.code, name: event.type.name } : null,
    city: session.city?.name ?? event.city?.name ?? null,
    guestCount: session.guestCount ?? event.guestCount,
    customerFirstName: firstName(event.customer.profile?.displayName),
    package: booking.package,
    status: booking.status,
    // Price and commission only on commission bookings: on bookings from the old margin
    // model the price would reveal Mehflix's margin.
    priceMinor: booking.commissionMinor === null ? null : booking.agreedAmount.toString(),
    commissionMinor: booking.commissionMinor?.toString() ?? null,
    /** What Mehflix pays the vendor: price minus commission (legacy: the recorded cost). */
    vendorCostMinor:
      vendorPayoutOf({ agreedAmount: booking.agreedAmount, commissionMinor: booking.commissionMinor, legacyCost: booking.planItem?.cost?.vendorCostMinor })?.toString() ?? null,
    eventManager: manager
      ? { name: manager.profile?.displayName ?? null, phone: manager.phone }
      : null,
    /**
     * Standard plans: once the advance is paid, the vendor gets the customer's
     * contact details to arrange the day and collect the balance directly.
     * Full-management plans never share them; the event manager is the contact.
     */
    customerContact: contactsShared(event.plan?.serviceLevel, booking)
      ? { name: event.customer.profile?.displayName ?? null, phone: event.customer.phone }
      : null,
    /** Mehflix's transfer of the vendor's share of the advance. */
    payout: booking.payout
      ? {
          amountMinor: booking.payout.amountMinor.toString(),
          status: booking.payout.status,
          reference: booking.payout.reference,
          paidAt: booking.payout.paidAt,
        }
      : null,
    /** The rest of the price, which the customer pays the vendor directly. */
    balanceMinor:
      booking.commissionMinor === null || !booking.payout || booking.status === "cancelled"
        ? null
        : (booking.agreedAmount - booking.commissionMinor - booking.payout.amountMinor).toString(),
    balanceReceivedAt: booking.balanceReceivedAt,
  };
}

export async function listRequests(userId: string, status: "pending" | "confirmed" | "declined" | "all") {
  const rows = await prisma.planItem.findMany({
    where: {
      vendor: { ownerUserId: userId, deletedAt: null },
      ...(status === "all" ? {} : { vendorStatus: status }),
      ...(status === "all" ? {} : { plan: { status: { not: "cancelled" } } }),
    },
    include: requestInclude,
    orderBy: [{ plan: { submittedAt: "desc" } }, { createdAt: "desc" }],
  });
  return rows.map(itemView);
}

export async function getRequest(userId: string, itemId: string) {
  const item = await prisma.planItem.findFirst({
    where: { id: itemId, vendor: { ownerUserId: userId, deletedAt: null } },
    include: requestInclude,
  });
  if (!item) throw new NotFoundError("Vendor request not found.");
  return {
    ...itemView(item),
    coordinatorName: item.plan.coordinator?.profile?.displayName ?? null,
  };
}

export async function respondToRequest(userId: string, itemId: string, response: VendorRequestResponse) {
  const result = await prisma.$transaction(async (tx) => {
    const item = await tx.planItem.findFirst({
      where: { id: itemId, vendor: { ownerUserId: userId, deletedAt: null } },
      select: {
        id: true,
        vendorStatus: true,
        plan: { select: { id: true, status: true, assignedCoordinatorId: true } },
      },
    });
    if (!item) throw new NotFoundError("Vendor request not found.");
    if (!["submitted", "in_review", "proposal_sent", "negotiating"].includes(item.plan.status)) {
      throw new UnprocessableError("This plan is no longer accepting vendor responses.");
    }
    if (item.vendorStatus === "replaced") {
      throw new UnprocessableError("This plan item has been replaced.");
    }

    const acceptedLine = await tx.proposalLine.findFirst({
      where: { planItemId: itemId, proposal: { status: "accepted" } },
      select: { id: true },
    });
    if (acceptedLine && response.priceMinor !== undefined) {
      throw new UnprocessableError("The customer has accepted a proposal for this item; its vendor cost can no longer be changed.");
    }

    const vendorStatus = response.available ? "confirmed" : "declined";
    await tx.planItem.update({ where: { id: itemId }, data: { vendorStatus } });
    if (response.available && response.priceMinor !== undefined) {
      await tx.planItemCost.upsert({
        where: { planItemId: itemId },
        create: {
          planItemId: itemId,
          vendorCostMinor: BigInt(response.priceMinor),
          notes: response.note || null,
          updatedByUserId: userId,
        },
        update: {
          vendorCostMinor: BigInt(response.priceMinor),
          ...(response.note !== undefined ? { notes: response.note || null } : {}),
          updatedByUserId: userId,
        },
      });
    } else if (response.available && response.note !== undefined) {
      await tx.planItemCost.updateMany({
        where: { planItemId: itemId },
        data: { notes: response.note || null, updatedByUserId: userId },
      });
    }
    return { plan: item.plan, vendorStatus };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  await Promise.all([
    notifyTeam(result.plan, "vendor_request.responded", {
      itemId,
      vendorStatus: result.vendorStatus,
      ...(response.priceMinor === undefined ? {} : { vendorCostMinor: response.priceMinor }),
      ...(response.note ? { note: response.note } : {}),
    }),
    audit(userId, "vendor_request.responded", "plan_item", itemId, {
      vendorStatus: result.vendorStatus,
      ...(response.priceMinor === undefined ? {} : { vendorCostMinor: response.priceMinor }),
      ...(response.note ? { note: response.note } : {}),
    }),
  ]);
  return { itemId, vendorStatus: result.vendorStatus };
}

export async function listBookings(userId: string) {
  const rows = await prisma.booking.findMany({
    where: {
      vendor: { ownerUserId: userId, deletedAt: null },
      planItemId: { not: null },
      deletedAt: null,
    },
    include: bookingInclude,
    orderBy: { startAt: "asc" },
  });
  return rows.map(bookingView);
}
