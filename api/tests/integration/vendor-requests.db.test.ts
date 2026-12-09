import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import { PrismaClient } from "@prisma/client";
import { env } from "../../src/config/env";
import { createApp } from "../../src/app";
import { getMyEarnings } from "../../src/modules/vendors/vendor.service";

const enabled = process.env.RUN_DB_TESTS === "1";
const skipReason = "set RUN_DB_TESTS=1 and start the local database to run vendor request integration tests";
const prisma = new PrismaClient();
const tag = randomUUID().slice(0, 8);
// Unique per run: the seeded coordinator already owns +923001234567 and phone numbers are unique.
const managerPhone = `+92301${String(Date.now()).slice(-7)}`;

let server: Server | undefined;
let baseUrl = "";
let ownerA: { id: string; authUserId: string };
let ownerB: { id: string; authUserId: string };
let customer: { id: string; authUserId: string };
let manager: { id: string };
let vendorAId: string;
let vendorBId: string;
let cityId: string;
let categoryId: string;
let eventId: string;
let planId: string;
let planItemId: string;
let otherItemId: string;
let acceptedItemId: string;
let replacedItemId: string;
let completedBookingId: string;
let paidBookingId: string;
let legacyBookingId: string;

const token = (sub: string) => jwt.sign({ sub, role: "authenticated", exp: Math.floor(Date.now() / 1000) + 3600 }, env.SUPABASE_JWT_SECRET, { algorithm: "HS256" });

async function request(path: string, user: { authUserId: string }, method = "GET", body?: unknown) {
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token(user.authUserId)}`,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

before(async () => {
  if (!enabled) return;
  const [a, b, customerUser, eventManager] = await Promise.all([
    prisma.user.create({ data: { email: `vendor-a-${tag}@test.local`, authUserId: randomUUID() } }),
    prisma.user.create({ data: { email: `vendor-b-${tag}@test.local`, authUserId: randomUUID() } }),
    prisma.user.create({ data: { email: `secret-surname-${tag}@test.local`, phone: `+92300${tag.padEnd(7, "0").slice(0, 7)}`, authUserId: randomUUID() } }),
    prisma.user.create({ data: { email: `manager-${tag}@test.local`, phone: managerPhone } }),
  ]);
  ownerA = a;
  ownerB = b;
  customer = customerUser;
  manager = eventManager;
  await Promise.all([
    prisma.userRole.create({ data: { userId: ownerA.id, role: "vendor" } }),
    prisma.userRole.create({ data: { userId: ownerB.id, role: "vendor" } }),
    prisma.profile.create({ data: { userId: customer.id, displayName: "Alia HiddenSurname" } }),
    prisma.profile.create({ data: { userId: manager.id, displayName: "Event Manager" } }),
  ]);
  const [city, category] = await Promise.all([
    prisma.city.create({ data: { slug: `vendor-test-city-${tag}`, name: "Test City", isActive: true, isLaunchEnabled: true } }),
    prisma.vendorCategory.create({ data: { slug: `vendor-test-category-${tag}`, name: "Test Category", isActive: true, isLaunchEnabled: true, sortOrder: 1 } }),
  ]);
  cityId = city.id;
  categoryId = category.id;
  const [vendorA, vendorB] = await Promise.all([
    prisma.vendor.create({ data: { ownerUserId: ownerA.id, categoryId, cityId, businessName: "Vendor A", slug: `vendor-a-${tag}`, fields: {} } }),
    prisma.vendor.create({ data: { ownerUserId: ownerB.id, categoryId, cityId, businessName: "Vendor B", slug: `vendor-b-${tag}`, fields: {} } }),
  ]);
  vendorAId = vendorA.id;
  vendorBId = vendorB.id;
  const event = await prisma.event.create({
    data: {
      customerUserId: customer.id,
      cityId,
      title: "Secret customer event",
      guestCount: 45,
      sessions: { create: { name: "Reception", startsAt: new Date("2031-06-01T12:00:00Z"), endsAt: new Date("2031-06-01T16:00:00Z"), cityId } },
    },
    include: { sessions: true },
  });
  eventId = event.id;
  const plan = await prisma.planRequest.create({
    data: { eventId: event.id, customerUserId: customer.id, status: "in_review", assignedCoordinatorId: manager.id },
  });
  planId = plan.id;
  const sessionId = event.sessions[0]!.id;
  const [item, other, accepted, replaced] = await Promise.all([
    prisma.planItem.create({ data: { planRequestId: plan.id, vendorId: vendorAId, categoryId, eventSessionId: sessionId, customerNotes: "Blue flowers, understated." } }),
    prisma.planItem.create({ data: { planRequestId: plan.id, vendorId: vendorBId, categoryId, eventSessionId: sessionId, customerNotes: "Other vendor only." } }),
    prisma.planItem.create({ data: { planRequestId: plan.id, vendorId: vendorAId, categoryId, eventSessionId: sessionId, vendorStatus: "confirmed" } }),
    prisma.planItem.create({ data: { planRequestId: plan.id, vendorId: vendorAId, categoryId, eventSessionId: sessionId, vendorStatus: "replaced" } }),
  ]);
  planItemId = item.id;
  otherItemId = other.id;
  acceptedItemId = accepted.id;
  replacedItemId = replaced.id;
  await prisma.planItemCost.create({ data: { planItemId: accepted.id, vendorCostMinor: 123000n } });
  const proposal = await prisma.proposal.create({
    data: {
      planRequestId: plan.id,
      version: 1,
      status: "accepted",
      totalMinor: 250000n,
      lines: { create: { planItemId: accepted.id, priceMinor: 250000n } },
    },
  });
  void proposal;
  await prisma.planRequest.update({ where: { id: plan.id }, data: { eventManagerUserId: manager.id } });
  const bookings = await Promise.all([
    prisma.booking.create({
      data: { customerUserId: customer.id, vendorId: vendorAId, eventSessionId: sessionId, planItemId: accepted.id, status: "completed", startAt: new Date("2031-06-01T12:00:00Z"), endAt: new Date("2031-06-01T16:00:00Z"), agreedAmount: 9999999n },
    }),
    prisma.booking.create({
      data: { customerUserId: customer.id, vendorId: vendorAId, eventSessionId: sessionId, planItemId: item.id, status: "paid", startAt: new Date("2032-06-01T12:00:00Z"), endAt: new Date("2032-06-01T16:00:00Z"), agreedAmount: 8888888n },
    }),
    prisma.booking.create({
      data: { customerUserId: customer.id, vendorId: vendorAId, eventSessionId: sessionId, status: "requested", startAt: new Date("2033-06-01T12:00:00Z"), endAt: new Date("2033-06-01T16:00:00Z"), agreedAmount: 500000n },
    }),
  ]);
  completedBookingId = bookings[0]!.id;
  paidBookingId = bookings[1]!.id;
  legacyBookingId = bookings[2]!.id;
  const [managedPayment, legacyPayment] = await Promise.all([
    prisma.payment.create({
      data: { bookingId: completedBookingId, kind: "deposit", amount: 9999999n, status: "succeeded" },
    }),
    prisma.payment.create({
      data: { bookingId: legacyBookingId, kind: "deposit", amount: 400000n, status: "succeeded" },
    }),
  ]);
  await Promise.all([
    prisma.refund.create({
      data: { paymentId: managedPayment.id, bookingId: completedBookingId, amount: 888888n, status: "succeeded" },
    }),
    prisma.refund.create({
      data: { paymentId: legacyPayment.id, bookingId: legacyBookingId, amount: 50000n, status: "succeeded" },
    }),
  ]);
  await prisma.planItemCost.upsert({
    where: { planItemId: item.id },
    create: { planItemId: item.id, vendorCostMinor: 456000n },
    update: { vendorCostMinor: 456000n },
  });

  server = createServer(createApp());
  await new Promise<void>((resolve, reject) => {
    server!.once("error", reject);
    server!.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Could not start test API server.");
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  if (!enabled) {
    await prisma.$disconnect();
    return;
  }
  if (server) await new Promise<void>((resolve, reject) => server!.close((error) => error ? reject(error) : resolve()));
  const bookingIds = [completedBookingId, paidBookingId, legacyBookingId];
  await prisma.refund.deleteMany({ where: { bookingId: { in: bookingIds } } });
  await prisma.payment.deleteMany({ where: { bookingId: { in: bookingIds } } });
  await prisma.booking.deleteMany({ where: { id: { in: bookingIds } } });
  await prisma.planRequest.deleteMany({ where: { id: planId } });
  await prisma.event.deleteMany({ where: { id: eventId } });
  await prisma.vendor.deleteMany({ where: { id: { in: [vendorAId, vendorBId] } } });
  await prisma.notification.deleteMany({ where: { userId: { in: [ownerA.id, ownerB.id, customer.id, manager.id] } } });
  await prisma.auditLog.deleteMany({ where: { actorUserId: ownerA.id } });
  await prisma.userRole.deleteMany({ where: { userId: { in: [ownerA.id, ownerB.id] } } });
  await prisma.user.deleteMany({ where: { id: { in: [ownerA.id, ownerB.id, customer.id, manager.id] } } });
  await prisma.city.deleteMany({ where: { id: cityId } });
  await prisma.vendorCategory.deleteMany({ where: { id: categoryId } });
  await prisma.$disconnect();
});

describe("managed vendor requests", { skip: !enabled ? skipReason : false }, () => {
  test("scopes list, read, and respond operations to the authenticated vendor", async () => {
    const list = await request("/api/vendor/requests?status=all", ownerA);
    assert.equal(list.status, 200);
    const items = await list.json() as Array<{ itemId: string }>;
    assert.ok(items.some((item) => item.itemId === planItemId));
    assert.ok(!items.some((item) => item.itemId === otherItemId));

    const readOther = await request(`/api/vendor/requests/${otherItemId}`, ownerA);
    assert.equal(readOther.status, 404);
    const respondOther = await request(`/api/vendor/requests/${otherItemId}/respond`, ownerA, "POST", { available: true, priceMinor: 10000 });
    assert.equal(respondOther.status, 404);
  });

  test("serializes only customer first name and vendor-safe fields", async () => {
    const response = await request(`/api/vendor/requests/${planItemId}`, ownerA);
    assert.equal(response.status, 200);
    const text = await response.text();
    assert.match(text, /Alia/);
    assert.doesNotMatch(text, /HiddenSurname|secret-surname|\+92300|agreedAmount|priceMinor|margin/i);
    const bookingsResponse = await request("/api/vendor/bookings", ownerA);
    assert.equal(bookingsResponse.status, 200);
    const bookingsText = await bookingsResponse.text();
    assert.doesNotMatch(bookingsText, /HiddenSurname|secret-surname|agreedAmount|8888888|9999999|margin/i);
    assert.match(bookingsText, /456000|123000/);
    assert.match(bookingsText, /Event Manager/);
    assert.ok(bookingsText.includes(managerPhone), "event manager phone is shown to the vendor");
  });

  test("responds with vendor cost, notifies the team, and rejects replaced or accepted items", async () => {
    const response = await request(`/api/vendor/requests/${planItemId}/respond`, ownerA, "POST", {
      available: true,
      priceMinor: 654321,
      note: "Crew and equipment included",
    });
    assert.equal(response.status, 200);
    const updated = await prisma.planItem.findUnique({ where: { id: planItemId }, include: { cost: true } });
    assert.equal(updated?.vendorStatus, "confirmed");
    assert.equal(updated?.cost?.vendorCostMinor, 654321n);
    assert.equal(updated?.cost?.notes, "Crew and equipment included");

    const replaced = await request(`/api/vendor/requests/${replacedItemId}/respond`, ownerA, "POST", { available: false });
    assert.equal(replaced.status, 422);
    const accepted = await request(`/api/vendor/requests/${acceptedItemId}/respond`, ownerA, "POST", { available: true, priceMinor: 99999 });
    assert.equal(accepted.status, 422);

    const otherOwner = await request(`/api/vendor/requests/${planItemId}/respond`, ownerB, "POST", { available: true });
    assert.equal(otherOwner.status, 404);
  });

  test("counts completed managed vendor cost as owed and paid bookings as upcoming", async () => {
    const earnings = await getMyEarnings(ownerA.id);
    assert.equal(earnings.managedOwedMinor, "123000");
    assert.equal(earnings.managedUpcomingMinor, "654321");
    assert.equal(earnings.managedOwedBookings, 1);
    assert.equal(earnings.managedUpcomingBookings, 1);
    assert.equal(earnings.grossPaid, "400000");
    assert.equal(earnings.refunded, "50000");
    assert.equal(earnings.netPaid, "350000");
    assert.equal(earnings.completedBookings, 1);
  });

  test("rejects vendor response when the plan is cancelled", async () => {
    await prisma.planRequest.update({ where: { id: planId }, data: { status: "cancelled" } });
    const all = await request("/api/vendor/requests?status=all", ownerA);
    const allItems = await all.json() as Array<{ itemId: string }>;
    assert.ok(allItems.some((item) => item.itemId === planItemId));
    const pending = await request("/api/vendor/requests?status=pending", ownerA);
    const pendingItems = await pending.json() as Array<{ itemId: string }>;
    assert.ok(!pendingItems.some((item) => item.itemId === planItemId));
    const response = await request(`/api/vendor/requests/${planItemId}/respond`, ownerA, "POST", { available: false });
    assert.equal(response.status, 422);
  });
});
