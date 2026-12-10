import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient, type Prisma } from "@prisma/client";
import { ConflictError } from "../../src/lib/errors";
import * as bookingService from "../../src/modules/bookings/booking.service";
import * as subscriptionService from "../../src/modules/subscriptions/subscription.service";
import * as adminService from "../../src/modules/admin/admin.service";
import * as vendorService from "../../src/modules/vendors/vendor.service";
import * as eventService from "../../src/modules/events/event.service";
import { computeRankingScore, recomputeVendorRanking } from "../../src/modules/vendors/ranking.service";
import { expireStaleBookings, expireStaleQuotes, sendBookingReminders } from "../../src/jobs/expiry";
import { getPaymentProvider } from "../../src/lib/payments/provider";

const enabled = process.env.RUN_DB_TESTS === "1";
const reason = "set RUN_DB_TESTS=1 and start the local database to run exit-gate tests";

let prisma: PrismaClient;
let tag: string;
let customerAId: string;
let customerBId: string;
let vendorOwnerId: string;
let vendorId: string;
let eventAId: string;
let eventBId: string;
let sessionAId: string;
let sessionBId: string;
let sessionCId: string;
let cityId: string;
let categoryId: string;
let quoteRequestId: string;
let quoteId: string;

const amount = 100000n;

function setupFailure(error: unknown): never {
  throw new Error(`exit-gate fixture setup failed: ${String(error)}`);
}

before(async () => {
  if (!enabled) return;
  prisma = new PrismaClient();
  tag = randomUUID().slice(0, 8);
  try {
    const [a, b, owner] = await Promise.all([
      prisma.user.create({ data: { email: `e2e-a-${tag}@test.local` } }),
      prisma.user.create({ data: { email: `e2e-b-${tag}@test.local` } }),
      prisma.user.create({ data: { email: `e2e-owner-${tag}@test.local` } }),
    ]);
    customerAId = a.id;
    customerBId = b.id;
    vendorOwnerId = owner.id;

    const city = await prisma.city.create({
      data: { slug: `e2e-city-${tag}`, name: `E2E City ${tag}`, isActive: true, isLaunchEnabled: true },
    });
    cityId = city.id;

    const category = await prisma.vendorCategory.create({
      data: { slug: `e2e-cat-${tag}`, name: `E2E Category ${tag}`, isActive: true, isLaunchEnabled: true, sortOrder: 1 },
    });
    categoryId = category.id;

    const vendor = await prisma.vendor.create({
      data: {
        ownerUserId: vendorOwnerId,
        categoryId,
        cityId,
        businessName: `E2E Vendor ${tag}`,
        slug: `e2e-vendor-${tag}`,
        verificationStatus: "approved",
        trustTier: "trusted",
        commissionBps: 1000,
        fields: {},
      },
    });
    vendorId = vendor.id;

    const eventA = await prisma.event.create({ data: { customerUserId: customerAId, title: `E2E Event A ${tag}` } });
    const eventB = await prisma.event.create({ data: { customerUserId: customerBId, title: `E2E Event B ${tag}` } });
    eventAId = eventA.id;
    eventBId = eventB.id;

    const sessionA = await prisma.eventSession.create({
      data: { eventId: eventAId, startsAt: new Date("2030-01-01T09:00:00Z"), endsAt: new Date("2030-01-01T09:00:00Z") },
    });
    const sessionB = await prisma.eventSession.create({
      data: { eventId: eventBId, startsAt: new Date("2030-01-01T09:00:00Z"), endsAt: new Date("2030-01-01T09:00:00Z") },
    });
    const sessionC = await prisma.eventSession.create({
      data: { eventId: eventAId, startsAt: new Date("2032-01-01T09:00:00Z"), endsAt: new Date("2032-01-01T12:00:00Z") },
    });
    sessionAId = sessionA.id;
    sessionBId = sessionB.id;
    sessionCId = sessionC.id;
  } catch (error) {
    setupFailure(error);
  }
});

after(async () => {
  if (!enabled || !prisma) return;
  try {
    await prisma.booking.deleteMany({ where: { vendorId } });
    await prisma.quote.deleteMany({ where: { vendorId } });
    await prisma.inquiry.deleteMany({ where: { vendorId } });
    await prisma.quoteRequestVendor.deleteMany({ where: { vendorId } });
    await prisma.quoteRequest.deleteMany({ where: { customerUserId: { in: [customerAId, customerBId] } } });
    await prisma.idempotencyKey.deleteMany({ where: { userId: { in: [customerAId, customerBId, vendorOwnerId] } } });
    await prisma.vendorSubscription.deleteMany({ where: { vendorId } });
    await prisma.subscriptionPlan.deleteMany({ where: { code: { startsWith: `e2e-plan-${tag}` } } });
    await prisma.notification.deleteMany({
      where: { userId: { in: [customerAId, customerBId, vendorOwnerId] } },
    });
    await prisma.auditLog.deleteMany({
      where: { actorUserId: { in: [customerAId, customerBId, vendorOwnerId] } },
    });
    await prisma.eventSession.deleteMany({ where: { id: { in: [sessionAId, sessionBId, sessionCId] } } });
    await prisma.event.deleteMany({ where: { id: { in: [eventAId, eventBId] } } });
    await prisma.vendor.deleteMany({ where: { id: vendorId } });
    await prisma.user.deleteMany({ where: { id: { in: [customerAId, customerBId, vendorOwnerId] } } });
    await prisma.city.deleteMany({ where: { id: cityId } });
    await prisma.vendorCategory.deleteMany({ where: { id: categoryId } });
  } catch (error) {
    console.error("exit-gate fixture cleanup failed", error);
  } finally {
    await prisma.$disconnect();
  }
});

interface BookingInput {
  customerUserId: string;
  eventSessionId: string;
  startAt: string;
  endAt: string;
  status?: "requested" | "accepted" | "paid" | "completed" | "cancelled" | "rejected" | "expired";
}

function createBooking(input: BookingInput): Promise<{ id: string }> {
  return prisma.booking.create({
    data: {
      customerUserId: input.customerUserId,
      vendorId,
      eventSessionId: input.eventSessionId,
      startAt: new Date(input.startAt),
      endAt: new Date(input.endAt),
      status: input.status ?? "requested",
      agreedAmount: amount,
      depositAmount: 20000n,
    },
    select: { id: true },
  });
}

async function asUser<T>(userId: string, fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET LOCAL ROLE authenticated");
    await tx.$queryRaw`SELECT set_config('request.jwt.claim.sub', ${userId}, true)`;
    return fn(tx);
  });
}

async function mapLimit<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<Array<PromiseSettledResult<R>>> {
  const results: Array<PromiseSettledResult<R>> = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    for (;;) {
      const index = next;
      next += 1;
      if (index >= items.length) return;
      try {
        results[index] = { status: "fulfilled", value: await fn(items[index], index) };
      } catch (reason) {
        results[index] = { status: "rejected", reason };
      }
    }
  });
  await Promise.all(workers);
  return results;
}

describe("exit gate: double-book prevention", { skip: !enabled ? reason : false }, () => {
  test("synchronous overlapping accepted bookings are rejected by the exclusion constraint", async () => {
    await createBooking({
      customerUserId: customerAId,
      eventSessionId: sessionAId,
      startAt: "2030-01-01T10:00:00Z",
      endAt: "2030-01-01T12:00:00Z",
      status: "accepted",
    });

    await assert.rejects(
      createBooking({
        customerUserId: customerBId,
        eventSessionId: sessionBId,
        startAt: "2030-01-01T11:00:00Z",
        endAt: "2030-01-01T13:00:00Z",
        status: "accepted",
      }),
      /23P01|exclusion|bookings_no_overlap|conflict|constraint/i,
    );

    const adjacent = await createBooking({
      customerUserId: customerBId,
      eventSessionId: sessionBId,
      startAt: "2030-01-01T12:00:00Z",
      endAt: "2030-01-01T14:00:00Z",
      status: "accepted",
    });
    assert.ok(adjacent.id, "adjacent non-overlapping booking should be allowed");
  });

  test("overlapping 'requested' bookings are allowed (only accepted/paid/completed reserve)", async () => {
    const requested = await createBooking({
      customerUserId: customerBId,
      eventSessionId: sessionBId,
      startAt: "2030-01-01T10:30:00Z",
      endAt: "2030-01-01T11:30:00Z",
      status: "requested",
    });
    assert.ok(requested.id);
  });

  test("50 overlapping attempts (bounded parallelism) leave exactly one winner", async () => {
    const base = Date.parse("2031-01-01T09:00:00Z");
    const inputs: BookingInput[] = Array.from({ length: 50 }, (_unused, index) => ({
      customerUserId: index % 2 === 0 ? customerAId : customerBId,
      eventSessionId: index % 2 === 0 ? sessionAId : sessionBId,
      startAt: new Date(base + index * 60_000).toISOString(),
      endAt: new Date(base + 60 * 60_000 + index * 60_000).toISOString(),
      status: "accepted" as const,
    }));

    const results = await mapLimit(inputs, 8, (input) => createBooking(input));
    const fulfilled = results.filter((r): r is PromiseFulfilledResult<{ id: string }> => r.status === "fulfilled");
    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");

    assert.equal(fulfilled.length, 1, "exactly one booking should win the race");
    assert.equal(rejected.length, 49, "all other attempts should be rejected");
    for (const failure of rejected) {
      assert.match(
        String(failure.reason),
        /23P01|exclusion|bookings_no_overlap|conflict|constraint|40P01|deadlock|could not serialize|connection pool/i,
      );
    }
  });
});

describe("exit gate: concurrent accepts surface a clean conflict (service)", { skip: !enabled ? reason : false }, () => {
  test("accepting an already-taken slot raises ConflictError, not a raw 500", async () => {
    const first = await createBooking({
      customerUserId: customerAId,
      eventSessionId: sessionAId,
      startAt: "2030-05-01T10:00:00Z",
      endAt: "2030-05-01T12:00:00Z",
    });
    const second = await createBooking({
      customerUserId: customerAId,
      eventSessionId: sessionAId,
      startAt: "2030-05-01T10:30:00Z",
      endAt: "2030-05-01T11:30:00Z",
    });

    await bookingService.transitionBooking(vendorOwnerId, first.id, "accepted");
    await assert.rejects(
      bookingService.transitionBooking(vendorOwnerId, second.id, "accepted"),
      (err: unknown) => err instanceof ConflictError && /already booked/i.test((err as Error).message),
    );
  });

  test("20 concurrent accepts yield one winner and 19 ConflictErrors", async () => {
    const base = Date.parse("2031-02-01T09:00:00Z");
    const bookings: Array<{ id: string }> = [];
    for (let index = 0; index < 20; index += 1) {
      bookings.push(
        await createBooking({
          customerUserId: customerAId,
          eventSessionId: sessionAId,
          startAt: new Date(base + index * 30_000).toISOString(),
          endAt: new Date(base + 60 * 60_000 + index * 30_000).toISOString(),
        }),
      );
    }

    const results = await mapLimit(bookings, 8, (booking) =>
      bookingService.transitionBooking(vendorOwnerId, booking.id, "accepted"),
    );
    const fulfilled = results.filter((r): r is PromiseFulfilledResult<unknown> => r.status === "fulfilled");
    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");

    assert.equal(fulfilled.length, 1, "exactly one accept should win");
    assert.equal(rejected.length, 19, "the other 19 accepts should be rejected");
    for (const failure of rejected) {
      assert.ok(
        failure.reason instanceof ConflictError,
        `expected ConflictError, got ${String(failure.reason)}`,
      );
    }
  });
});

describe("exit gate: booking state machine (DB backstop)", { skip: !enabled ? reason : false }, () => {
  test("rejects illegal status jumps and allows the canonical chain", async () => {
    const booking = await createBooking({
      customerUserId: customerAId,
      eventSessionId: sessionAId,
      startAt: "2030-02-01T10:00:00Z",
      endAt: "2030-02-01T12:00:00Z",
    });

    await assert.rejects(
      prisma.booking.update({ where: { id: booking.id }, data: { status: "completed" } }),
      /invalid booking transition|check_violation/i,
    );

    await prisma.booking.update({ where: { id: booking.id }, data: { status: "accepted" } });
    await prisma.booking.update({ where: { id: booking.id }, data: { status: "paid" } });
    await prisma.booking.update({ where: { id: booking.id }, data: { status: "completed" } });

    await assert.rejects(
      prisma.booking.update({ where: { id: booking.id }, data: { status: "cancelled" } }),
      /invalid booking transition|check_violation/i,
    );
  });
});

describe("exit gate: review eligibility", { skip: !enabled ? reason : false }, () => {
  test("reviews are rejected unless the booking is completed", async () => {
    const booking = await createBooking({
      customerUserId: customerAId,
      eventSessionId: sessionAId,
      startAt: "2030-03-01T10:00:00Z",
      endAt: "2030-03-01T11:00:00Z",
      status: "accepted",
    });

    await assert.rejects(
      prisma.review.create({
        data: { bookingId: booking.id, customerUserId: customerAId, vendorId, rating: 5, text: "great" },
      }),
      /completed bookings|check_violation/i,
    );
  });

  test("the booking's own customer may review a completed booking", async () => {
    const booking = await createBooking({
      customerUserId: customerAId,
      eventSessionId: sessionAId,
      startAt: "2030-03-02T10:00:00Z",
      endAt: "2030-03-02T11:00:00Z",
      status: "completed",
    });

    const review = await prisma.review.create({
      data: { bookingId: booking.id, customerUserId: customerAId, vendorId, rating: 5, text: "excellent" },
      select: { id: true },
    });
    assert.ok(review.id);
  });

  test("a different user cannot review someone else's booking", async () => {
    const booking = await createBooking({
      customerUserId: customerAId,
      eventSessionId: sessionAId,
      startAt: "2030-03-03T10:00:00Z",
      endAt: "2030-03-03T11:00:00Z",
      status: "completed",
    });

    await assert.rejects(
      prisma.review.create({
        data: { bookingId: booking.id, customerUserId: customerBId, vendorId, rating: 1, text: "spam" },
      }),
      /booking customer|check_violation/i,
    );
  });
});

describe("exit gate: tenant isolation (RLS)", { skip: !enabled ? reason : false }, () => {
  test("a customer can only read their own bookings", async () => {
    const own = await createBooking({
      customerUserId: customerAId,
      eventSessionId: sessionAId,
      startAt: "2030-04-01T10:00:00Z",
      endAt: "2030-04-01T11:00:00Z",
    });
    const foreign = await createBooking({
      customerUserId: customerBId,
      eventSessionId: sessionBId,
      startAt: "2030-04-01T12:00:00Z",
      endAt: "2030-04-01T13:00:00Z",
    });

    const visible = await asUser(customerAId, async (tx) => {
      return tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM "bookings"`;
    });

    const ids = visible.map((row) => row.id);
    assert.ok(ids.includes(own.id), "customer should see their own booking");
    assert.ok(!ids.includes(foreign.id), "customer must not see another customer's booking");
  });
});

describe("exit gate: privilege escalation blocked", { skip: !enabled ? reason : false }, () => {
  test("authenticated users cannot self-assign a staff role", async () => {
    await assert.rejects(
      asUser(customerAId, async (tx) => {
        await tx.$executeRaw`INSERT INTO "user_roles" ("userId", "role") VALUES (${customerAId}::uuid, 'super_admin')`;
      }),
      /row-level security|permission denied|violates/i,
    );
  });

  test("a vendor owner cannot change privileged vendor columns", async () => {
    await assert.rejects(
      asUser(vendorOwnerId, async (tx) => {
        await tx.$executeRaw`UPDATE "vendors" SET "suspendedAt" = now() WHERE "id" = ${vendorId}::uuid`;
      }),
      /privileged vendor fields|insufficient_privilege|permission denied/i,
    );
  });

  test("a vendor owner edits its profile through the API only, never directly", async () => {
    await assert.rejects(
      asUser(vendorOwnerId, async (tx) => {
        await tx.$executeRaw`UPDATE "vendors" SET "description" = 'owner-edited' WHERE "id" = ${vendorId}::uuid`;
      }),
      /permission denied/i,
    );
    await vendorService.updateVendor(vendorOwnerId, vendorId, { description: "owner-edited" });
    const vendor = await prisma.vendor.findUnique({ where: { id: vendorId }, select: { description: true } });
    assert.equal(vendor?.description, "owner-edited");
  });
});

describe("exit gate: quote request → inquiry → quote → booking", { skip: !enabled ? reason : false }, () => {
  test("fan-out creates one inquiry per vendor and replays idempotently", async () => {
    const key = `qr-${tag}-${randomUUID()}`;
    const input = {
      eventSessionId: sessionCId,
      title: "Stage decor",
      message: "Looking for a full stage setup for the event",
      vendorIds: [vendorId],
      idempotencyKey: key,
    };

    const first = await bookingService.createQuoteRequest(customerAId, input);
    quoteRequestId = first.id;
    assert.equal(first.inquiries.length, 1);
    assert.equal(first.inquiries[0].vendorId, vendorId);

    const replay = await bookingService.createQuoteRequest(customerAId, input);
    assert.equal(replay.id, first.id, "same idempotency key must return the same request");
    assert.equal(await prisma.inquiry.count({ where: { quoteRequestId: first.id } }), 1);

    const inbox = await bookingService.listVendorInquiries(vendorOwnerId);
    assert.ok(inbox.some((inquiry) => inquiry.quoteRequestId === first.id));
  });

  test("submitting a quote marks the inquiry and invitation responded", async () => {
    const inquiry = await prisma.inquiry.findFirstOrThrow({ where: { quoteRequestId } });
    const quote = await bookingService.submitQuote(vendorOwnerId, inquiry.id, {
      subtotalAmount: 150000,
      items: [{ label: "Stage setup", quantity: 1, unitAmount: 150000, amount: 150000 }],
    });
    quoteId = quote.id;

    const updatedInquiry = await prisma.inquiry.findUniqueOrThrow({ where: { id: inquiry.id } });
    assert.equal(updatedInquiry.status, "responded");
    const invitation = await prisma.quoteRequestVendor.findFirst({ where: { quoteRequestId, vendorId } });
    assert.equal(invitation?.status, "responded");
  });

  test("accepting the quote creates a requested booking", async () => {
    const booking = await bookingService.acceptQuote(customerAId, quoteId);
    assert.equal(booking.status, "requested");
    const persisted = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
    assert.equal(persisted.vendorId, vendorId);
    assert.equal(persisted.quoteId, quoteId);
  });
});

describe("exit gate: expiry jobs", { skip: !enabled ? reason : false }, () => {
  test("stale requested bookings and expired quotes are swept", async () => {
    const stale = await createBooking({
      customerUserId: customerAId,
      eventSessionId: sessionBId,
      startAt: "2033-01-01T09:00:00Z",
      endAt: "2033-01-01T10:00:00Z",
    });
    await prisma.booking.update({
      where: { id: stale.id },
      data: { createdAt: new Date(Date.now() - 100 * 3_600_000) },
    });

    const expiredBookings = await expireStaleBookings(new Date(), 48);
    assert.ok(expiredBookings >= 1, "at least the seeded stale booking should expire");
    const staleRow = await prisma.booking.findUniqueOrThrow({ where: { id: stale.id } });
    assert.equal(staleRow.status, "expired");

    const inquiry = await prisma.inquiry.create({
      data: { quoteRequestId, eventSessionId: sessionCId, vendorId, message: "expiry probe" },
    });
    const quote = await prisma.quote.create({
      data: {
        inquiryId: inquiry.id,
        vendorId,
        subtotalAmount: 1000n,
        currency: "PKR",
        status: "sent",
        expiresAt: new Date(Date.now() - 60_000),
      },
    });

    const expiredQuotes = await expireStaleQuotes();
    assert.ok(expiredQuotes >= 1, "the stale sent quote should expire");
    const quoteRow = await prisma.quote.findUniqueOrThrow({ where: { id: quote.id } });
    assert.equal(quoteRow.status, "expired");
  });

  test("upcoming booking reminders are sent once per participant", async () => {
    const start = new Date(Date.now() + 12 * 3_600_000);
    const booking = await createBooking({
      customerUserId: customerAId,
      eventSessionId: sessionBId,
      startAt: start.toISOString(),
      endAt: new Date(start.getTime() + 3_600_000).toISOString(),
      status: "accepted",
    });

    await sendBookingReminders();
    const countFor = () =>
      prisma.notification.count({
        where: { type: "booking.reminder", payload: { path: ["bookingId"], equals: booking.id } },
      });
    assert.equal(await countFor(), 2, "customer and vendor should each be reminded");

    await sendBookingReminders();
    assert.equal(await countFor(), 2, "a second sweep must not duplicate reminders");
  });
});

describe("exit gate: vendor subscriptions", { skip: !enabled ? reason : false }, () => {
  test("lists, subscribes, exposes the current plan, and cancels", async () => {
    const planCode = `e2e-plan-${tag}`;
    await subscriptionService.upsertPlan(vendorOwnerId, {
      code: planCode,
      name: `E2E Featured ${tag}`,
      priceAmount: 1000,
      entitlements: { featured: true },
    });

    const plans = await subscriptionService.listPlans();
    assert.ok(plans.some((plan) => plan.code === planCode));

    const subscribed = await subscriptionService.subscribeVendor(vendorOwnerId, { planCode, months: 2 });
    assert.equal(subscribed.status, "active");
    assert.equal(subscribed.plan.code, planCode);

    const me = await subscriptionService.getMySubscription(vendorOwnerId);
    assert.equal(me.subscription?.id, subscribed.id);

    const all = await subscriptionService.listAllSubscriptions({ page: 1, pageSize: 20, status: "active" });
    assert.ok(all.data.some((row) => row.id === subscribed.id));

    const cancelled = await subscriptionService.cancelMySubscription(vendorOwnerId);
    assert.equal(cancelled.status, "cancelled");
  });
});

describe("exit gate: vendor ranking signals", { skip: !enabled ? reason : false }, () => {
  test("completed bookings and a featured subscription raise the score", async () => {
    const baseline = await recomputeVendorRanking(vendorId);

    await createBooking({
      customerUserId: customerAId,
      eventSessionId: sessionAId,
      startAt: "2033-02-01T10:00:00Z",
      endAt: "2033-02-01T11:00:00Z",
      status: "completed",
    });
    const afterBooking = await recomputeVendorRanking(vendorId);
    assert.ok(afterBooking > baseline, "a completed booking must raise the score");

    const planCode = `e2e-plan-${tag}`;
    await subscriptionService.upsertPlan(vendorOwnerId, {
      code: planCode,
      name: `E2E Featured ${tag}`,
      priceAmount: 1000,
      entitlements: { featured: true },
    });
    const subscribed = await subscriptionService.subscribeVendor(vendorOwnerId, { planCode });
    assert.equal(subscribed.isFeatured, true);

    const afterFeatured = await recomputeVendorRanking(vendorId);
    assert.ok(afterFeatured > afterBooking + 500, "featured placement must add a large boost");
  });

  test("faster first response produces a higher score", () => {
    const base = {
      trustTier: "verified" as const,
      ratingAvg: 4,
      ratingCount: 10,
      completedBookings: 5,
      featured: false,
    };
    const fast = computeRankingScore({ ...base, avgResponseHours: 1 });
    const slow = computeRankingScore({ ...base, avgResponseHours: 48 });
    assert.ok(fast - slow >= 99, "a 1h first response should outrank a 48h response");
  });
});

describe("exit gate: public visibility filters", { skip: !enabled ? reason : false }, () => {
  test("suspended vendors disappear from public detail and listing", async () => {
    const slug = `e2e-vendor-${tag}`;
    await prisma.vendor.update({ where: { id: vendorId }, data: { suspendedAt: new Date() } });
    try {
      await assert.rejects(vendorService.getVendorBySlug(slug), /not found/i);
      const listed = await vendorService.listVendors({ page: 1, pageSize: 50 });
      assert.ok(
        !listed.data.some((vendor) => (vendor as { id?: string }).id === vendorId),
        "suspended vendor must not appear in public listings",
      );
    } finally {
      await prisma.vendor.update({ where: { id: vendorId }, data: { suspendedAt: null } });
    }
  });

  test("soft-deleted events are hidden from the owner's list", async () => {
    const event = await prisma.event.create({
      data: { customerUserId: customerAId, title: `E2E Hidden Event ${tag}` },
    });
    try {
      await prisma.event.update({ where: { id: event.id }, data: { deletedAt: new Date() } });
      const events = await eventService.listEvents(customerAId);
      assert.ok(!events.some((row) => row.id === event.id), "soft-deleted event must be hidden");
    } finally {
      await prisma.event.delete({ where: { id: event.id } });
    }
  });
});

describe("exit gate: marketplace analytics", { skip: !enabled ? reason : false }, () => {
  test("aggregates users, bookings, payments, and subscription counts", async () => {
    const analytics = await adminService.getMarketplaceAnalytics();
    assert.ok(analytics.users.total >= 3);
    assert.equal(typeof analytics.bookings.byStatus, "object");
    assert.ok(Number(analytics.payments.grossPaid) >= 0);
    assert.ok(Number(analytics.subscriptions.active) >= 0);
  });
});

describe("exit gate: payment provider seam", { skip: !enabled ? reason : false }, () => {
  test("the stub provider returns a deterministic succeeded charge", async () => {
    const provider = getPaymentProvider();
    assert.equal(provider.name, "stub");
    const charge = await provider.charge({ reference: "booking-x", amount: 100n, currency: "PKR", kind: "deposit" });
    assert.equal(charge.status, "succeeded");
    assert.ok(charge.providerRef.startsWith("stub_booking-x_"));
  });
});
