import { Prisma } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { liveVendorWhere } from "../vendors/vendor.serialize";
import { vendorPayoutOf } from "../plans/plan.common";
import { canTransition, BOOKING_TRANSITIONS } from "@mehflix/shared";
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError, UnprocessableError } from "../../lib/errors";
import { notify } from "../../lib/notify";
import { audit } from "../../lib/audit";
import { recomputeVendorRanking } from "../vendors/ranking.service";

const bookingInclude = {
  vendor: { include: { category: true, city: true } },
  eventSession: true,
  package: true,
  quote: { include: { items: true } },
  stateEvents: { orderBy: { createdAt: "desc" as const }, take: 10 },
  payments: { orderBy: { createdAt: "desc" as const } },
  planItem: { select: { planRequestId: true, cost: { select: { vendorCostMinor: true } } } },
} satisfies Prisma.BookingInclude;

type BookingFull = Prisma.BookingGetPayload<{ include: typeof bookingInclude }>;

const quoteRequestInclude = {
  vendors: { include: { vendor: { include: { category: true, city: true } } } },
  inquiries: { include: { quotes: { include: { items: true }, orderBy: { createdAt: "desc" as const } } } },
} satisfies Prisma.QuoteRequestInclude;

const RETRYABLE_DB_CODES = ["40P01", "40001"] as const;

function dbErrorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function isBookingOverlapConflict(err: unknown): boolean {
  const text = dbErrorText(err);
  return text.includes("bookings_no_overlap") || text.includes("23P01");
}

function isRetryableDbError(err: unknown): boolean {
  const text = dbErrorText(err);
  return (
    RETRYABLE_DB_CODES.some((code) => text.includes(code)) ||
    /deadlock detected|could not serialize access/i.test(text)
  );
}

async function retryTransient<T>(operation: () => Promise<T>, attempts = 5): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await operation();
    } catch (err) {
      if (attempt >= attempts || !isRetryableDbError(err)) throw err;
      await new Promise((resolve) => setTimeout(resolve, 10 * attempt + Math.floor(Math.random() * 15)));
    }
  }
}

async function getDepositAmount(agreedAmount: number): Promise<bigint> {
  const setting = await prisma.platformSetting.findUnique({ where: { key: "protected_advance_percent" } });
  const pct = typeof setting?.value === "number" ? setting.value : 20;
  return BigInt(Math.round((agreedAmount * pct) / 100));
}

/**
 * Who is looking decides what money they see. For bookings the Mehflix team made
 * from a customer plan, the vendor sees its payout (price minus Mehflix's commission);
 * the customer sees the price and never the commission.
 */
type BookingView = "customer" | "vendor";

function serialize(b: BookingFull, view: BookingView) {
  const managed = b.planItemId !== null;
  const amount =
    managed && view === "vendor"
      ? vendorPayoutOf({ agreedAmount: b.agreedAmount, commissionMinor: b.commissionMinor, legacyCost: b.planItem?.cost?.vendorCostMinor })
      : b.agreedAmount;
  return {
    id: b.id,
    status: b.status,
    managedByMehflix: managed,
    planId: view === "customer" ? (b.planItem?.planRequestId ?? null) : null,
    startAt: b.startAt,
    endAt: b.endAt,
    timezone: b.timezone,
    agreedAmount: amount === null ? null : amount.toString(),
    depositAmount: b.depositAmount.toString(),
    currency: b.currency,
    vendor: { id: b.vendor.id, businessName: b.vendor.businessName, slug: b.vendor.slug, category: b.vendor.category.name, city: b.vendor.city.name },
    eventSession: { id: b.eventSession.id, name: b.eventSession.name, startsAt: b.eventSession.startsAt },
    package: b.package ? { id: b.package.id, name: b.package.name } : null,
    quote: !managed && b.quote ? { id: b.quote.id, subtotalAmount: b.quote.subtotalAmount.toString(), items: b.quote.items } : null,
    stateEvents: b.stateEvents.map((e) => ({ id: e.id, fromStatus: e.fromStatus, toStatus: e.toStatus, reason: e.reason, createdAt: e.createdAt })),
    payments: managed && view === "vendor" ? [] : b.payments.map((p) => ({ id: p.id, kind: p.kind, amount: p.amount.toString(), status: p.status, createdAt: p.createdAt })),
    createdAt: b.createdAt,
  };
}

export async function listBookings(userId: string, role: "customer" | "vendor") {
  const where = role === "vendor"
    ? { vendor: { ownerUserId: userId }, deletedAt: null }
    : { customerUserId: userId, deletedAt: null };

  const bookings = await prisma.booking.findMany({
    where,
    include: bookingInclude,
    orderBy: { createdAt: "desc" },
  });
  return bookings.map((b) => serialize(b, role));
}

export async function getBooking(userId: string, bookingId: string) {
  const booking = await prisma.booking.findUnique({ where: { id: bookingId }, include: bookingInclude });
  if (!booking || booking.deletedAt) throw new NotFoundError("Booking not found.");
  const isCustomer = booking.customerUserId === userId;
  const isVendor = booking.vendor.ownerUserId === userId;
  if (!isCustomer && !isVendor) throw new ForbiddenError();
  return serialize(booking, isCustomer ? "customer" : "vendor");
}

export async function createBooking(userId: string, input: {
  vendorId: string; eventSessionId: string; packageId?: string; quoteId?: string;
  startAt: string; endAt: string; timezone?: string; agreedAmount: number; idempotencyKey?: string;
}) {
  // Idempotency check
  if (input.idempotencyKey) {
    const existing = await prisma.idempotencyKey.findUnique({
      where: { scope_key_userId: { scope: "booking", key: input.idempotencyKey, userId } },
    });
    if (existing?.resourceId) {
      const b = await prisma.booking.findUnique({ where: { id: existing.resourceId }, include: bookingInclude });
      if (b) return serialize(b, "customer");
    }
  }

  const vendor = await prisma.vendor.findUnique({ where: { id: input.vendorId } });
  if (!vendor || vendor.verificationStatus !== "approved" || vendor.suspendedAt) {
    throw new BadRequestError("Vendor is not available for booking.");
  }

  const session = await prisma.eventSession.findUnique({
    where: { id: input.eventSessionId },
    include: { event: true },
  });
  if (!session) throw new NotFoundError("Event session not found.");
  if (session.event.customerUserId !== userId) throw new ForbiddenError();

  const depositAmount = await getDepositAmount(input.agreedAmount);

  let booking: BookingFull;
  try {
    booking = await retryTransient(() => prisma.booking.create({
      data: {
        customerUserId: userId,
        vendorId: input.vendorId,
        eventSessionId: input.eventSessionId,
        packageId: input.packageId ?? null,
        quoteId: input.quoteId ?? null,
        startAt: new Date(input.startAt),
        endAt: new Date(input.endAt),
        timezone: input.timezone ?? "Asia/Karachi",
        agreedAmount: BigInt(input.agreedAmount),
        depositAmount,
        idempotencyKey: input.idempotencyKey ?? null,
      },
      include: bookingInclude,
    }));
  } catch (err) {
    if (isBookingOverlapConflict(err)) {
      throw new ConflictError("Vendor is already booked for this time slot.");
    }
    throw err;
  }

  await prisma.bookingStateEvent.create({
    data: { bookingId: booking.id, fromStatus: null, toStatus: "requested", actorUserId: userId },
  });

  if (input.idempotencyKey) {
    await prisma.idempotencyKey.create({
      data: { scope: "booking", key: input.idempotencyKey, userId, resourceType: "booking", resourceId: booking.id },
    });
  }

  await notify({ userId, type: "booking.requested", payload: { bookingId: booking.id } });
  await notify({ userId: vendor.ownerUserId, type: "booking.new_request", payload: { bookingId: booking.id } });

  return serialize(booking, "customer");
}

export async function transitionBooking(userId: string, bookingId: string, toStatus: string, reason?: string) {
  const booking = await prisma.booking.findUnique({ where: { id: bookingId }, include: { vendor: true } });
  if (!booking || booking.deletedAt) throw new NotFoundError("Booking not found.");

  const isCustomer = booking.customerUserId === userId;
  const isVendor = booking.vendor.ownerUserId === userId;
  if (!isCustomer && !isVendor) throw new ForbiddenError();
  if (booking.planItemId) {
    // Managed bookings change only through the plan (customer) or the Mehflix team.
    throw new ForbiddenError("This booking is managed by the Mehflix team. Contact your event manager.");
  }

  const from = booking.status;
  const to = toStatus as typeof from;

  if (!canTransition(BOOKING_TRANSITIONS, from, to)) {
    throw new UnprocessableError(`Cannot transition booking from ${from} to ${to}.`);
  }

  // Authorization per transition
  if (to === "accepted" && !isVendor) throw new ForbiddenError("Only the vendor can accept a booking.");
  if (to === "rejected" && !isVendor) throw new ForbiddenError("Only the vendor can reject a booking.");
  if (to === "completed" && !isVendor) throw new ForbiddenError("Only the vendor can mark as completed.");
  if (to === "paid" && !isCustomer) throw new ForbiddenError("Only the customer can mark as paid.");

  try {
    await retryTransient(() =>
      prisma.booking.update({ where: { id: bookingId }, data: { status: to } }),
    );
  } catch (err) {
    if (isBookingOverlapConflict(err)) {
      throw new ConflictError("Vendor is already booked for this time slot.");
    }
    throw err;
  }
  await prisma.bookingStateEvent.create({
    data: { bookingId, fromStatus: from, toStatus: to, actorUserId: userId, reason: reason ?? null },
  });

  await audit(userId, `booking.${to}`, "booking", bookingId);

  if (to === "completed") {
    await recomputeVendorRanking(booking.vendorId);
  }

  const notifyUserId = isCustomer ? booking.vendor.ownerUserId : booking.customerUserId;
  await notify({ userId: notifyUserId, type: `booking.${to}`, payload: { bookingId } });

  const updated = await prisma.booking.findUnique({ where: { id: bookingId }, include: bookingInclude });
  return serialize(updated!, isCustomer ? "customer" : "vendor");
}

// Quote requests
export async function createQuoteRequest(userId: string, input: {
  eventSessionId: string; title: string; message: string; vendorIds: string[]; idempotencyKey?: string;
}) {
  const scope = "quote_request";
  if (input.idempotencyKey) {
    const existing = await prisma.idempotencyKey.findUnique({
      where: { scope_key_userId: { scope, key: input.idempotencyKey, userId } },
    });
    if (existing?.resourceId) {
      const existingRequest = await prisma.quoteRequest.findUnique({
        where: { id: existing.resourceId },
        include: quoteRequestInclude,
      });
      if (existingRequest) return existingRequest;
    }
  }

  const session = await prisma.eventSession.findUnique({
    where: { id: input.eventSessionId },
    include: { event: true },
  });
  if (!session) throw new NotFoundError("Event session not found.");
  if (session.event.customerUserId !== userId) throw new ForbiddenError();

  const vendors = await prisma.vendor.findMany({
    where: { id: { in: input.vendorIds }, ...liveVendorWhere },
    select: { id: true, ownerUserId: true },
  });
  if (vendors.length !== input.vendorIds.length) {
    throw new BadRequestError("One or more vendors are not available for quote requests.");
  }

  let createdId: string;
  try {
    createdId = await prisma.$transaction(async (tx) => {
      const created = await tx.quoteRequest.create({
        data: {
          eventSessionId: input.eventSessionId,
          customerUserId: userId,
          title: input.title,
          message: input.message,
          idempotencyKey: input.idempotencyKey ?? null,
          vendors: { create: input.vendorIds.map((vendorId) => ({ vendorId })) },
        },
        select: { id: true },
      });

      // A quote request fans out into one inquiry per invited vendor, so each
      // vendor can respond with a quote against a stable inquiry id.
      await tx.inquiry.createMany({
        data: input.vendorIds.map((vendorId) => ({
          quoteRequestId: created.id,
          eventSessionId: input.eventSessionId,
          vendorId,
          message: input.message,
        })),
      });

      if (input.idempotencyKey) {
        await tx.idempotencyKey.create({
          data: {
            scope,
            key: input.idempotencyKey,
            userId,
            resourceType: "quote_request",
            resourceId: created.id,
          },
        });
      }

      return created.id;
    });
  } catch (err) {
    // A concurrent retry lost the unique race: return the persisted winner.
    if (input.idempotencyKey && (err as { code?: string }).code === "P2002") {
      const winner = await prisma.idempotencyKey.findUnique({
        where: { scope_key_userId: { scope, key: input.idempotencyKey, userId } },
      });
      if (winner?.resourceId) {
        const existingRequest = await prisma.quoteRequest.findUnique({
          where: { id: winner.resourceId },
          include: quoteRequestInclude,
        });
        if (existingRequest) return existingRequest;
      }
    }
    throw err;
  }

  const qr = await prisma.quoteRequest.findUnique({ where: { id: createdId }, include: quoteRequestInclude });
  if (!qr) throw new NotFoundError("Quote request not found.");

  const owners = new Map(vendors.map((vendor) => [vendor.id, vendor.ownerUserId]));
  for (const vendorId of input.vendorIds) {
    const ownerUserId = owners.get(vendorId);
    if (ownerUserId) {
      await notify({ userId: ownerUserId, type: "quote_request.received", payload: { quoteRequestId: qr.id } });
    }
  }

  return qr;
}

export async function listVendorInquiries(userId: string, status?: string) {
  return prisma.inquiry.findMany({
    where: {
      vendor: { ownerUserId: userId, deletedAt: null },
      ...(status ? { status: status as never } : {}),
    },
    include: {
      quoteRequest: { select: { id: true, title: true, message: true, customerUserId: true, createdAt: true } },
      eventSession: {
        select: {
          id: true,
          name: true,
          startsAt: true,
          endsAt: true,
          venueText: true,
          event: { select: { id: true, title: true } },
        },
      },
      package: { select: { id: true, name: true, pricingMode: true } },
      quotes: { include: { items: true }, orderBy: { createdAt: "desc" } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function listQuoteRequests(userId: string) {
  return prisma.quoteRequest.findMany({
    where: { customerUserId: userId },
    include: {
      vendors: { include: { vendor: { include: { category: true, city: true } } } },
      inquiries: { include: { quotes: { include: { items: true } } } },
    },
    orderBy: { createdAt: "desc" },
  });
}

// Vendor: submit quote
export async function submitQuote(userId: string, inquiryId: string, input: {
  subtotalAmount: number; currency?: string; expiresAt?: string; terms?: string;
  items: Array<{ label: string; quantity: number; unitAmount: number; amount: number }>;
}) {
  const inquiry = await prisma.inquiry.findUnique({ where: { id: inquiryId }, include: { vendor: true } });
  if (!inquiry) throw new NotFoundError("Inquiry not found.");
  if (inquiry.vendor.ownerUserId !== userId) throw new ForbiddenError();

  const quote = await prisma.$transaction(async (tx) => {
    const created = await tx.quote.create({
      data: {
        inquiryId,
        vendorId: inquiry.vendorId,
        subtotalAmount: BigInt(input.subtotalAmount),
        currency: input.currency ?? "PKR",
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
        terms: input.terms ?? null,
        items: {
          create: input.items.map((item) => ({
            label: item.label,
            quantity: item.quantity,
            unitAmount: BigInt(item.unitAmount),
            amount: BigInt(item.amount),
          })),
        },
      },
      include: { items: true },
    });

    await tx.inquiry.update({ where: { id: inquiryId }, data: { status: "responded" } });
    await tx.quoteRequestVendor.updateMany({
      where: { quoteRequestId: inquiry.quoteRequestId, vendorId: inquiry.vendorId },
      data: { status: "responded", respondedAt: new Date() },
    });

    return created;
  });

  // Notify customer
  const qr = await prisma.quoteRequest.findUnique({ where: { id: inquiry.quoteRequestId } });
  if (qr) await notify({ userId: qr.customerUserId, type: "quote.received", payload: { quoteId: quote.id } });

  return quote;
}

export async function acceptQuote(userId: string, quoteId: string) {
  const quote = await prisma.quote.findUnique({
    where: { id: quoteId },
    include: { inquiry: { include: { quoteRequest: true, eventSession: true } } },
  });
  if (!quote) throw new NotFoundError("Quote not found.");
  if (quote.inquiry.quoteRequest.customerUserId !== userId) throw new ForbiddenError();

  if (quote.status === "accepted") {
    const existing = await prisma.booking.findFirst({
      where: { quoteId, deletedAt: null },
      include: bookingInclude,
    });
    if (existing) return serialize(existing, "customer");
  }

  if (quote.status !== "sent") throw new UnprocessableError("Quote is no longer available.");
  if (quote.expiresAt && quote.expiresAt < new Date()) throw new UnprocessableError("Quote has expired.");

  const session = quote.inquiry.eventSession;
  const depositAmount = await getDepositAmount(Number(quote.subtotalAmount));

  let booking: BookingFull;
  try {
    booking = await retryTransient(() => prisma.$transaction(async (tx) => {
      await tx.quote.update({ where: { id: quoteId }, data: { status: "accepted" } });
      const created = await tx.booking.create({
        data: {
          customerUserId: userId,
          vendorId: quote.vendorId,
          eventSessionId: session.id,
          quoteId: quote.id,
          startAt: session.startsAt,
          endAt: session.endsAt,
          timezone: session.timezone,
          agreedAmount: quote.subtotalAmount,
          depositAmount,
        },
        include: bookingInclude,
      });
      await tx.bookingStateEvent.create({
        data: { bookingId: created.id, fromStatus: null, toStatus: "requested", actorUserId: userId },
      });
      return created;
    }));
  } catch (err) {
    if (isBookingOverlapConflict(err)) {
      throw new ConflictError("Vendor is already booked for this time slot.");
    }
    throw err;
  }

  await notify({ userId, type: "booking.created_from_quote", payload: { bookingId: booking.id } });
  return serialize(booking, "customer");
}
