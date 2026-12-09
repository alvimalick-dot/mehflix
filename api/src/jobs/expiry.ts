import { prisma } from "../config/prisma";
import { notify } from "../lib/notify";
import { audit } from "../lib/audit";

const DEFAULT_REQUEST_TTL_HOURS = 48;

export async function getBookingRequestTtlHours(): Promise<number> {
  const setting = await prisma.platformSetting.findUnique({
    where: { key: "booking_request_ttl_hours" },
  });
  const value = setting?.value;
  return typeof value === "number" && value > 0 ? value : DEFAULT_REQUEST_TTL_HOURS;
}

/** Expire `requested` bookings that were never accepted within the configured TTL. */
export async function expireStaleBookings(now = new Date(), ttlHours?: number): Promise<number> {
  const ttl = ttlHours ?? (await getBookingRequestTtlHours());
  const cutoff = new Date(now.getTime() - ttl * 3_600_000);

  const stale = await prisma.booking.findMany({
    where: { status: "requested", deletedAt: null, createdAt: { lt: cutoff } },
    select: { id: true, customerUserId: true, vendor: { select: { ownerUserId: true } } },
    take: 500,
  });

  let expired = 0;
  for (const booking of stale) {
    const result = await prisma.booking.updateMany({
      where: { id: booking.id, status: "requested" },
      data: { status: "expired" },
    });
    if (result.count !== 1) continue;

    await prisma.bookingStateEvent.create({
      data: {
        bookingId: booking.id,
        fromStatus: "requested",
        toStatus: "expired",
        actorUserId: null,
        reason: `auto-expired after ${ttl}h request TTL`,
      },
    });
    await audit(null, "booking.expired", "booking", booking.id, { reason: "request_ttl", ttlHours: ttl });
    await notify({ userId: booking.customerUserId, type: "booking.expired", payload: { bookingId: booking.id } });
    await notify({ userId: booking.vendor.ownerUserId, type: "booking.expired", payload: { bookingId: booking.id } });
    expired += 1;
  }

  return expired;
}

/** Expire vendor quotes whose validity window has passed. */
export async function expireStaleQuotes(now = new Date()): Promise<number> {
  const stale = await prisma.quote.findMany({
    where: { status: "sent", expiresAt: { lt: now } },
    select: { id: true },
    take: 1000,
  });

  let expired = 0;
  for (const quote of stale) {
    const result = await prisma.quote.updateMany({
      where: { id: quote.id, status: "sent" },
      data: { status: "expired" },
    });
    if (result.count === 1) expired += 1;
  }
  return expired;
}

/** Notify participants about upcoming accepted/paid bookings exactly once each. */
export async function sendBookingReminders(now = new Date(), leadHours = 24): Promise<number> {
  const windowEnd = new Date(now.getTime() + leadHours * 3_600_000);
  const upcoming = await prisma.booking.findMany({
    where: {
      status: { in: ["accepted", "paid"] },
      deletedAt: null,
      startAt: { gte: now, lte: windowEnd },
    },
    select: { id: true, customerUserId: true, startAt: true, vendor: { select: { ownerUserId: true } } },
    take: 500,
  });

  let sent = 0;
  for (const booking of upcoming) {
    const recipients = new Set([booking.customerUserId, booking.vendor.ownerUserId]);
    for (const userId of recipients) {
      const already = await prisma.notification.findFirst({
        where: {
          userId,
          type: "booking.reminder",
          payload: { path: ["bookingId"], equals: booking.id },
        },
        select: { id: true },
      });
      if (already) continue;
      await notify({
        userId,
        type: "booking.reminder",
        payload: { bookingId: booking.id, startAt: booking.startAt.toISOString(), leadHours },
      });
      sent += 1;
    }
  }
  return sent;
}

export interface ExpirySweepResult {
  expiredBookings: number;
  expiredQuotes: number;
  remindersSent: number;
}

export async function runExpirySweep(now = new Date()): Promise<ExpirySweepResult> {
  const [expiredBookings, expiredQuotes, remindersSent] = await Promise.all([
    expireStaleBookings(now),
    expireStaleQuotes(now),
    sendBookingReminders(now),
  ]);
  return { expiredBookings, expiredQuotes, remindersSent };
}
