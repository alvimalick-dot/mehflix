/**
 * Managed marketplace exit gates: customer plan → Mehflix team proposal →
 * accept → booking amount → vendors booked → complete → review,
 * plus the privacy rules (no vendor contact / cost / margin to customers, no
 * customer price to vendors) and the new search/calendar/pricing behaviour.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import jwt from "jsonwebtoken";
import { PrismaClient, type Prisma } from "@prisma/client";
import type { PlanSubmit } from "@mehflix/shared";

const enabled = process.env.RUN_DB_TESTS === "1";
const reason = "set RUN_DB_TESTS=1 and start the local database to run managed plan tests";

let prisma: PrismaClient;
let tag: string;
const ids: Record<string, string> = {};
const VENDOR_PHONE = "+923339990001";
const VENDOR_PRICE = 777_777_00; // the vendor's own (direct) price; distinctive, never shown to a customer
const LINE_PRICE = 700_000_00; // Mehflix's price: at or below the vendor's own price
const FINAL_PRICE = LINE_PRICE - 50_000_00;
const COMMISSION_BPS = 1000; // fixture vendors' commission (10%)
const AUTH = { customerA: randomUUID(), customerB: randomUUID(), owner: randomUUID(), coordinator: randomUUID() };

// Loaded lazily so the modules read the test env.
let planSvc: typeof import("../../src/modules/plans/plan.service");
let teamSvc: typeof import("../../src/modules/team/team.service");
let bookingSvc: typeof import("../../src/modules/bookings/booking.service");
let vendorSvc: typeof import("../../src/modules/vendors/vendor.service");

let server: Server | undefined;
let base = "";

function token(authUserId: string) {
  return jwt.sign({ sub: authUserId, role: "authenticated", aud: "authenticated" }, process.env.SUPABASE_JWT_SECRET!, {
    algorithm: "HS256",
    expiresIn: "10m",
  });
}

async function http(path: string, who: string, init: RequestInit = {}) {
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token(who)}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  return { status: res.status, text: await res.text() };
}

function draft(overrides: Partial<PlanSubmit> = {}): PlanSubmit {
  return {
    idempotencyKey: randomUUID(),
    eventType: `e2e_type_${tag}`,
    citySlug: `e2e-city-${tag}`,
    guestCount: 300,
    notes: "Evening event, family friendly",
    sessions: [
      { key: "d1", name: "Mehndi", date: "2031-03-14", start: "18:00", end: "23:00" },
      { key: "d2", name: "Barat", date: "2031-03-15", start: "19:00", end: "00:30" },
    ],
    items: [
      { vendorId: ids.vendor1!, sessionKey: "d1", notes: "Garden area please" },
      { vendorId: ids.vendor2!, sessionKey: "d2" },
    ],
    ...overrides,
  };
}

async function asUser<T>(userId: string, fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET LOCAL ROLE authenticated");
    await tx.$queryRaw`SELECT set_config('request.jwt.claim.sub', ${userId}, true)`;
    return fn(tx);
  });
}

before(async () => {
  if (!enabled) return;
  prisma = new PrismaClient();
  tag = randomUUID().slice(0, 8);
  planSvc = await import("../../src/modules/plans/plan.service");
  teamSvc = await import("../../src/modules/team/team.service");
  bookingSvc = await import("../../src/modules/bookings/booking.service");
  vendorSvc = await import("../../src/modules/vendors/vendor.service");

  const mk = (key: keyof typeof AUTH, role: "customer" | "vendor" | "coordinator", name: string) =>
    prisma.user.create({
      data: {
        email: `mp-${key}-${tag}@test.local`,
        authUserId: AUTH[key],
        phone: key === "owner" ? "+923339990002" : null,
        roles: { create: [{ role }] },
        profile: { create: { displayName: name } },
      },
    });
  const [a, b, owner, coord] = await Promise.all([
    mk("customerA", "customer", "Sana Malik"),
    mk("customerB", "customer", "Bilal Khan"),
    mk("owner", "vendor", "Vendor Owner"),
    mk("coordinator", "coordinator", "Ayesha Team"),
  ]);
  ids.customerA = a.id;
  ids.customerB = b.id;
  ids.owner = owner.id;
  ids.coordinator = coord.id;

  const city = await prisma.city.create({ data: { slug: `e2e-city-${tag}`, name: `Mp City ${tag}`, isActive: true, isLaunchEnabled: true } });
  const venues = await prisma.vendorCategory.create({
    data: { slug: `mp_venue_${tag}`, name: "Mp Venues", isActive: true, isLaunchEnabled: true, metadata: { pricingModes: ["starting_from"] } },
  });
  const decor = await prisma.vendorCategory.create({
    data: { slug: `mp_decor_${tag}`, name: "Mp Decor", isActive: true, isLaunchEnabled: true, metadata: { pricingModes: ["on_request"] } },
  });
  const hidden = await prisma.vendorCategory.create({ data: { slug: `mp_hidden_${tag}`, name: "Hidden", isActive: true, isLaunchEnabled: false } });
  ids.city = city.id;
  ids.venues = venues.id;
  ids.decor = decor.id;
  ids.hidden = hidden.id;

  const et = await prisma.eventType.create({
    data: {
      code: `e2e_type_${tag}`, name: "Mp Wedding", isActive: true, isLaunchEnabled: true,
      metadata: { defaultSessions: [{ name: "Mehndi", start: "18:00", end: "23:00" }] },
      categorySuggestions: { create: [{ categoryId: venues.id, sortOrder: 1 }] },
      checklistItems: { create: [{ label: "Confirm dates", isRequired: true }] },
    },
  });
  ids.eventType = et.id;

  const v = (slug: string, categoryId: string, name: string) =>
    prisma.vendor.create({
      data: {
        ownerUserId: owner.id, categoryId, cityId: city.id, businessName: name, slug: `${slug}-${tag}`,
        verificationStatus: "approved", trustTier: "verified", phone: VENDOR_PHONE, addressLine: "House 12, Secret Street", commissionBps: 1000,
        fields: { capacity: 500, privateNote: "owner only" },
      },
    });
  const [v1, v2, v3, v4] = await Promise.all([
    v("mp-venue", venues.id, "Green Acres Farmhouse"),
    v("mp-decor", decor.id, "Royal Decor"),
    v("mp-venue-alt", venues.id, "Alt Hall"),
    v("mp-hidden", hidden.id, "Hidden Vendor"),
  ]);
  ids.vendor1 = v1.id;
  ids.vendor2 = v2.id;
  ids.vendor3 = v3.id;
  ids.vendor4 = v4.id;
  // Approved, but Mehflix hasn't set a commission: not live.
  const v5 = await prisma.vendor.create({
    data: { ownerUserId: owner.id, categoryId: venues.id, cityId: city.id, businessName: "No Commission Hall", slug: `mp-nocomm-${tag}`, verificationStatus: "approved", trustTier: "verified", fields: {} },
  });
  ids.vendor5 = v5.id;

  process.env.NODE_ENV = "test";
  const { createApp } = await import("../../src/app");
  server = createApp().listen(0);
  await new Promise<void>((r) => server!.once("listening", () => r()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  if (server) await new Promise<void>((r) => server!.close(() => r()));
  if (!enabled || !prisma) return;
  try {
    const users = [ids.customerA, ids.customerB, ids.owner, ids.coordinator].filter(Boolean) as string[];
    const vendors = [ids.vendor1, ids.vendor2, ids.vendor3, ids.vendor4, ids.vendor5].filter(Boolean) as string[];
    await prisma.platformReview.deleteMany({ where: { customerUserId: { in: users } } });
    await prisma.review.deleteMany({ where: { vendorId: { in: vendors } } });
    await prisma.booking.deleteMany({ where: { vendorId: { in: vendors } } });
    await prisma.planRequest.deleteMany({ where: { customerUserId: { in: users } } }); // cascades items/proposals/payments
    await prisma.event.deleteMany({ where: { customerUserId: { in: users } } });
    await prisma.availability.deleteMany({ where: { vendorId: { in: vendors } } });
    await prisma.package.deleteMany({ where: { vendorId: { in: vendors } } });
    await prisma.vendor.deleteMany({ where: { id: { in: vendors } } });
    await prisma.eventType.deleteMany({ where: { id: ids.eventType } });
    await prisma.vendorCategory.deleteMany({ where: { id: { in: [ids.venues!, ids.decor!, ids.hidden!] } } });
    await prisma.city.deleteMany({ where: { id: ids.city } });
    await prisma.notification.deleteMany({ where: { userId: { in: users } } });
    await prisma.auditLog.deleteMany({ where: { actorUserId: { in: users } } });
    await prisma.user.deleteMany({ where: { id: { in: users } } });
  } catch (err) {
    console.error("managed plan cleanup failed", err);
  } finally {
    await prisma.$disconnect();
  }
});

describe("managed plans", { skip: !enabled ? reason : false }, () => {
  test("submit is idempotent and creates the event, sessions and checklist", async () => {
    const d = draft();
    const first = await planSvc.submitPlan(ids.customerA!, ["customer"], d);
    const again = await planSvc.submitPlan(ids.customerA!, ["customer"], d);
    assert.equal(first.id, again.id);
    assert.equal(first.status, "submitted");
    assert.equal(first.event.sessions.length, 2);
    // Barat ends after midnight: 19:00 → 00:30 next day (PKT).
    const barat = first.event.sessions[1]!;
    assert.equal(new Date(barat.startsAt).toISOString(), "2031-03-15T14:00:00.000Z");
    assert.equal(new Date(barat.endsAt).toISOString(), "2031-03-15T19:30:00.000Z");
    assert.equal(first.event.checklist.length, 1);
    assert.equal(await prisma.planRequest.count({ where: { customerUserId: ids.customerA } }), 1);
    ids.plan = first.id;
  });

  test("vendor-only accounts cannot send plans; other customers cannot see the plan", async () => {
    await assert.rejects(planSvc.submitPlan(ids.owner!, ["vendor"], draft()), /customer account/);
    await assert.rejects(planSvc.getMyPlan(ids.customerB!, ids.plan!), /not found/i);
  });

  test("plans with unavailable vendors are rejected", async () => {
    await assert.rejects(
      planSvc.submitPlan(ids.customerA!, ["customer"], draft({ items: [{ vendorId: ids.vendor4!, sessionKey: "d1" }] })),
      /no longer available/,
    );
    await assert.rejects(
      planSvc.submitPlan(ids.customerA!, ["customer"], draft({ items: [{ vendorId: ids.vendor5!, sessionKey: "d1" }] })),
      /no longer available/,
    );
  });

  test("team confirms vendors and proposes at or below their price; commission is snapshotted; no counter-offers", async () => {
    const assigned = await teamSvc.assignPlan(ids.coordinator!, ids.plan!);
    assert.equal(assigned.status, "in_review");
    const [i1, i2] = assigned.items;

    await assert.rejects(
      teamSvc.sendProposal(ids.coordinator!, ids.plan!, { lines: [{ planItemId: i1!.id, priceMinor: LINE_PRICE }] }),
      /Confirm/,
    );
    await teamSvc.updateItem(ids.coordinator!, ids.plan!, i1!.id, { vendorStatus: "confirmed", vendorCostMinor: VENDOR_PRICE });
    // Decor vendor declines; the team proposes an alternative for the customer to approve.
    await teamSvc.updateItem(ids.coordinator!, ids.plan!, i2!.id, { vendorStatus: "declined" });
    const withAlt = await teamSvc.addItem(ids.coordinator!, ids.plan!, { vendorId: ids.vendor3!, replacesItemId: i2!.id, vendorCostMinor: 100_000_00 });
    const alt = withAlt.items.find((x) => x.replacesItemId === i2!.id)!;
    assert.equal(withAlt.items.find((x) => x.id === i2!.id)!.vendorStatus, "replaced");

    // Mehflix never charges more than the vendor's own price.
    await assert.rejects(
      teamSvc.sendProposal(ids.coordinator!, ids.plan!, { lines: [{ planItemId: i1!.id, priceMinor: VENDOR_PRICE + 1 }] }),
      /above the vendor's own price/,
    );
    const v1 = await teamSvc.sendProposal(ids.coordinator!, ids.plan!, {
      lines: [{ planItemId: i1!.id, priceMinor: LINE_PRICE }, { planItemId: alt.id, priceMinor: 90_000_00 }],
    });
    // Paying before accepting is refused.
    await assert.rejects(planSvc.payBookingAmount(ids.customerA!, ids.plan!, randomUUID()), /Accept a proposal/);
    assert.equal(v1.status, "proposal_sent");
    const l1 = v1.proposals[0]!.lines.find((l) => l.planItemId === i1!.id)!;
    assert.equal(l1.commissionBps, COMMISSION_BPS);
    assert.equal(l1.commissionMinor, String(LINE_PRICE / 10));
    assert.equal(l1.vendorPayoutMinor, String(LINE_PRICE - LINE_PRICE / 10));
    assert.equal(v1.money.commissionMinor, String((LINE_PRICE + 90_000_00) / 10));

    // Counter-offers are gone; the customer asks questions in the plan chat instead.
    const p1 = (await planSvc.getMyPlan(ids.customerA!, ids.plan!)).proposals[0]!;
    const counter = await http(`/api/plans/${ids.plan}/proposals/${p1.id}/counter`, AUTH.customerA, { method: "POST", body: JSON.stringify({ amountMinor: 1000 }) });
    assert.equal(counter.status, 404);

    // The team sends a better price; the old proposal is superseded.
    const v2 = await teamSvc.sendProposal(ids.coordinator!, ids.plan!, {
      lines: [{ planItemId: i1!.id, priceMinor: FINAL_PRICE }, { planItemId: alt.id, priceMinor: 90_000_00 }],
      message: "Best we can do",
    });
    assert.equal(v2.proposals[0]!.version, 2);
    assert.equal(v2.proposals[1]!.status, "superseded");
    await assert.rejects(planSvc.acceptProposal(ids.customerA!, ids.plan!, p1.id), /newer proposal replaced/);

    // Changing the vendor's commission later doesn't touch a sent proposal.
    await prisma.vendor.update({ where: { id: ids.vendor1 }, data: { commissionBps: 500 } });
    try {
      const line = await prisma.proposalLine.findFirstOrThrow({ where: { proposalId: v2.proposals[0]!.id, planItemId: i1!.id } });
      assert.equal(line.commissionBps, COMMISSION_BPS);
      assert.equal(line.commissionMinor, BigInt(FINAL_PRICE / 10));
    } finally {
      await prisma.vendor.update({ where: { id: ids.vendor1 }, data: { commissionBps: COMMISSION_BPS } });
    }

    const accepted = await planSvc.acceptProposal(ids.customerA!, ids.plan!, v2.proposals[0]!.id);
    assert.equal(accepted.status, "accepted");
    assert.equal(accepted.payment.bookingAmountPercent, 20);
    assert.equal(accepted.payment.bookingAmountMinor, String(((FINAL_PRICE + 90_000_00) * 20) / 100));
    ids.altItem = alt.id;
    ids.item1 = i1!.id;
  });

  test("in production the test payment is refused and nothing is written", async () => {
    const prev = { node: process.env.NODE_ENV, allow: process.env.ALLOW_TEST_PAYMENTS, provider: process.env.PAYMENT_PROVIDER };
    process.env.NODE_ENV = "production";
    process.env.PAYMENT_PROVIDER = "stub";
    delete process.env.ALLOW_TEST_PAYMENTS;
    try {
      await assert.rejects(
        planSvc.payBookingAmount(ids.customerA!, ids.plan!, randomUUID()),
        (err: { statusCode?: number; message?: string }) => err.statusCode === 422 && /coming soon/.test(err.message ?? ""),
      );
      const res = await http(`/api/plans/${ids.plan}/pay`, AUTH.customerA, { method: "POST", body: JSON.stringify({ idempotencyKey: randomUUID() }) });
      assert.equal(res.status, 422);
      assert.match(res.text, /coming soon/);
      const cfg = (await fetch(`${base}/api/config/booking-amount`).then((r) => r.json())) as Record<string, unknown>;
      assert.equal(cfg.onlinePayments, false);
      assert.equal(cfg.testPayments, false);
    } finally {
      process.env.NODE_ENV = prev.node;
      if (prev.allow === undefined) delete process.env.ALLOW_TEST_PAYMENTS;
      else process.env.ALLOW_TEST_PAYMENTS = prev.allow;
      if (prev.provider === undefined) delete process.env.PAYMENT_PROVIDER;
      else process.env.PAYMENT_PROVIDER = prev.provider;
    }
    assert.equal(await prisma.payment.count({ where: { planRequestId: ids.plan } }), 0);
    assert.equal(await prisma.booking.count({ where: { planItem: { planRequestId: ids.plan } } }), 0);
    assert.equal((await prisma.planRequest.findUniqueOrThrow({ where: { id: ids.plan } })).status, "accepted");
  });

  test("paying the booking amount books the vendors exactly once", async () => {
    // Ten concurrent payments with different keys: one wins, the rest are refused.
    const keys = Array.from({ length: 10 }, () => randomUUID());
    const results = await Promise.allSettled(keys.map((k) => planSvc.payBookingAmount(ids.customerA!, ids.plan!, k)));
    for (const r of results) {
      if (r.status === "rejected") assert.equal((r.reason as { statusCode?: number }).statusCode, 409, String(r.reason));
      else assert.equal(r.value.status, "booked");
    }
    const winner = await prisma.payment.findMany({ where: { planRequestId: ids.plan } });
    assert.equal(winner.length, 1);
    const key = winner[0]!.idempotencyKey!;
    const paid = await planSvc.payBookingAmount(ids.customerA!, ids.plan!, key);
    assert.equal(paid.status, "booked");
    const again = await planSvc.payBookingAmount(ids.customerA!, ids.plan!, key);
    assert.equal(again.status, "booked");
    assert.equal(await prisma.payment.count({ where: { planRequestId: ids.plan } }), 1);

    const bookings = await prisma.booking.findMany({ where: { planItem: { planRequestId: ids.plan } } });
    assert.equal(bookings.length, 2);
    assert.ok(bookings.every((b) => b.status === "paid" && b.customerUserId === ids.customerA));
    const b1 = bookings.find((b) => b.planItemId === ids.item1)!;
    assert.equal(b1.agreedAmount, BigInt(FINAL_PRICE));
    assert.equal(b1.commissionBps, COMMISSION_BPS);
    assert.equal(b1.commissionMinor, BigInt(FINAL_PRICE / 10));
    ids.booking1 = b1.id;

    // The advance is split: each vendor's share (20% of its price minus commission)
    // is owed to the vendor; the rest is Mehflix's commission. Debits equal credits.
    const payment = winner[0]!;
    const ledger = await prisma.ledgerEntry.findMany({ where: { paymentId: payment.id } });
    const sum = (account: string, direction: string) => ledger.filter((l) => l.account === account && l.direction === direction).reduce((t, l) => t + l.amount, 0n);
    assert.equal(sum("customer_advance", "debit"), payment.amount);
    assert.equal(sum("platform_escrow", "credit"), 0n, "commission plans don't use the old escrow line");
    const payouts = await prisma.vendorPayout.findMany({ where: { bookingId: { in: bookings.map((b) => b.id) } } });
    assert.equal(payouts.length, 2);
    for (const b of bookings) {
      const po = payouts.find((x) => x.bookingId === b.id)!;
      assert.equal(po.status, "pending");
      assert.equal(po.vendorId, b.vendorId);
      assert.equal(po.amountMinor, (b.agreedAmount * 20n) / 100n - b.commissionMinor!);
    }
    const shares = payouts.reduce((t, p) => t + p.amountMinor, 0n);
    assert.equal(sum("vendor_payable", "credit"), shares);
    assert.equal(sum("mehflix_commission", "credit"), payment.amount - shares);
    assert.equal(sum("management_fee", "credit"), 0n, "standard plans have no management fee");
    const credits = ledger.filter((l) => l.direction === "credit").reduce((t, l) => t + l.amount, 0n);
    assert.equal(credits, payment.amount);
    ids.payout1 = payouts.find((x) => x.bookingId === b1.id)!.id;
  });

  test("vendor sees its payout (price minus commission); the customer never sees the commission", async () => {
    const vendorView = await bookingSvc.getBooking(ids.owner!, ids.booking1!);
    assert.equal(vendorView.agreedAmount, String(FINAL_PRICE - FINAL_PRICE / 10));
    assert.deepEqual(vendorView.payments, []);
    const customerView = await bookingSvc.getBooking(ids.customerA!, ids.booking1!);
    assert.equal(customerView.agreedAmount, String(FINAL_PRICE));
    assert.ok(!/commission/i.test(JSON.stringify(customerView)));
    // The vendor's booking list shows the price, Mehflix's commission and its payout.
    const list = await http("/api/vendor/bookings", AUTH.owner);
    assert.equal(list.status, 200, list.text);
    const mine = (JSON.parse(list.text) as Array<Record<string, unknown>>).find((b) => b.id === ids.booking1)!;
    assert.equal(mine.priceMinor, String(FINAL_PRICE));
    assert.equal(mine.commissionMinor, String(FINAL_PRICE / 10));
    assert.equal(mine.vendorCostMinor, String(FINAL_PRICE - FINAL_PRICE / 10));
    // Standard plan, advance paid: the vendor gets the customer's contact details,
    // the pending transfer, and the balance the customer pays it directly.
    assert.deepEqual(mine.customerContact, { name: "Sana Malik", phone: null });
    const share = (FINAL_PRICE * 20) / 100 - FINAL_PRICE / 10;
    assert.deepEqual({ ...(mine.payout as object), paidAt: null }, { amountMinor: String(share), status: "pending", reference: null, paidAt: null });
    assert.equal(mine.balanceMinor, String(FINAL_PRICE - (FINAL_PRICE * 20) / 100));
    assert.equal(mine.balanceReceivedAt, null);
    await assert.rejects(bookingSvc.transitionBooking(ids.owner!, ids.booking1!, "completed"), /managed by the Mehflix team/);
    await assert.rejects(bookingSvc.transitionBooking(ids.customerA!, ids.booking1!, "cancelled"), /managed by the Mehflix team/);
  });

  test("customer plan JSON: vendor phone only after the advance (standard plan); never vendor price, commission or margin", async () => {
    const plan = await planSvc.getMyPlan(ids.customerA!, ids.plan!);
    const view = JSON.stringify(plan);
    for (const secret of ["+923339990002", `mp-owner-${tag}@test.local`, String(VENDOR_PRICE), "Secret Street", "vendorCost", "vendorPrice", "margin", "commission", "payout"]) {
      assert.ok(!view.includes(secret), `customer plan leaked ${secret}`);
    }
    const venue = plan.items.find((it) => it.id === ids.item1)!;
    assert.deepEqual(venue.vendorContact, { businessName: "Green Acres Farmhouse", phone: VENDOR_PHONE });
    assert.deepEqual(venue.vendorBalance, { amountMinor: String(FINAL_PRICE - (FINAL_PRICE * 20) / 100), receivedAt: null });
    assert.equal(plan.payment.balancePaidTo, "vendors");
    // Declined/replaced items never booked carry no contact.
    assert.ok(plan.items.filter((it) => !it.booking).every((it) => it.vendorContact === null));
  });

  test("payouts: only a super admin lists and marks them paid; the vendor confirms the balance", async () => {
    const adminAuth = randomUUID();
    const admin = await prisma.user.create({
      data: { email: `mp-payadmin-${tag}@test.local`, authUserId: adminAuth, roles: { create: [{ role: "super_admin" }] }, profile: { create: { displayName: "Pay Admin" } } },
    });
    try {
      // Vendor saves a bank account; a bad IBAN is refused; nobody reads it via Supabase.
      const bad = await http("/api/vendor/payout-account", AUTH.owner, { method: "PUT", body: JSON.stringify({ bankName: "Meezan", accountTitle: "Green Acres", iban: "1234" }) });
      assert.equal(bad.status, 400);
      const saved = await http("/api/vendor/payout-account", AUTH.owner, { method: "PUT", body: JSON.stringify({ bankName: "Meezan Bank", accountTitle: "Green Acres", iban: "pk36 scbl 0000 0011 2345 6702" }) });
      assert.equal(saved.status, 200, saved.text);
      assert.equal(JSON.parse(saved.text).iban, "PK36SCBL0000001123456702");
      await assert.rejects(asUser(ids.owner!, (tx) => tx.$queryRawUnsafe(`select "payoutIban" from vendors limit 1`)), /permission denied/);
      await assert.rejects(asUser(ids.owner!, (tx) => tx.$queryRawUnsafe(`select * from vendor_payouts limit 1`)), /permission denied/);

      // Coordinators and customers can't see payouts.
      assert.equal((await http("/api/admin/payouts", AUTH.coordinator)).status, 403);
      assert.equal((await http(`/api/admin/payouts/${ids.payout1}/paid`, AUTH.coordinator, { method: "POST", body: JSON.stringify({ reference: "FT123" }) })).status, 403);

      const list = await http("/api/admin/payouts", adminAuth);
      assert.equal(list.status, 200, list.text);
      const row = (JSON.parse(list.text) as Array<{ id: string; bankAccount: { iban: string } | null; vendor: { businessName: string } }>).find((p) => p.id === ids.payout1)!;
      assert.equal(row.vendor.businessName, "Green Acres Farmhouse");
      assert.equal(row.bankAccount?.iban, "PK36SCBL0000001123456702");

      const noRef = await http(`/api/admin/payouts/${ids.payout1}/paid`, adminAuth, { method: "POST", body: JSON.stringify({}) });
      assert.equal(noRef.status, 400);
      const paid = await http(`/api/admin/payouts/${ids.payout1}/paid`, adminAuth, { method: "POST", body: JSON.stringify({ reference: "IBFT-778899" }) });
      assert.equal(paid.status, 200, paid.text);
      assert.equal(JSON.parse(paid.text).status, "paid");
      const twice = await http(`/api/admin/payouts/${ids.payout1}/paid`, adminAuth, { method: "POST", body: JSON.stringify({ reference: "again" }) });
      assert.equal(twice.status, 422);
      const out = await prisma.ledgerEntry.findMany({ where: { bookingId: ids.booking1, account: { in: ["vendor_payable", "vendor_paid_out"] } } });
      const payable = out.filter((l) => l.account === "vendor_payable").reduce((t, l) => t + (l.direction === "credit" ? l.amount : -l.amount), 0n);
      assert.equal(payable, 0n, "nothing left owed to the vendor");

      // The vendor sees the transfer and confirms the customer paid the balance.
      const mine = JSON.parse((await http("/api/vendor/payouts", AUTH.owner)).text) as Array<{ id: string; status: string; reference: string }>;
      assert.deepEqual(mine.find((p) => p.id === ids.payout1) && { status: "paid", reference: "IBFT-778899" }, { status: "paid", reference: "IBFT-778899" });
      const other = await http(`/api/vendor/bookings/${ids.booking1}/balance-received`, AUTH.coordinator, { method: "POST" });
      assert.equal(other.status, 403);
      const got = await http(`/api/vendor/bookings/${ids.booking1}/balance-received`, AUTH.owner, { method: "POST" });
      assert.equal(got.status, 200, got.text);
      const plan = await planSvc.getMyPlan(ids.customerA!, ids.plan!);
      assert.ok(plan.items.find((it) => it.id === ids.item1)!.vendorBalance?.receivedAt);
    } finally {
      await prisma.auditLog.deleteMany({ where: { actorUserId: admin.id } });
      await prisma.user.delete({ where: { id: admin.id } });
    }
  });

  test("HTTP: customer endpoints leak nothing; direct vendor paths are closed; team routes are staff-only", async () => {
    const secrets = ["+923339990002", `mp-owner-${tag}@test.local`, String(VENDOR_PRICE), "Secret Street", "privateNote", "ownerUserId", "commission", "payoutIban"];
    for (const path of [`/api/plans/${ids.plan}`, "/api/plans", "/api/bookings", `/api/bookings/${ids.booking1}`, `/api/vendors?city=e2e-city-${tag}`, `/api/vendors/mp-venue-${tag}`]) {
      const res = await http(path, AUTH.customerA);
      assert.equal(res.status, 200, `${path} → ${res.status} ${res.text.slice(0, 200)}`);
      for (const s of secrets) assert.ok(!res.text.includes(s), `${path} leaked ${s}`);
      // The vendor phone is released only inside the customer's own paid standard plan.
      if (!path.startsWith(`/api/plans/${ids.plan}`)) assert.ok(!res.text.includes(VENDOR_PHONE), `${path} leaked the vendor phone`);
    }
    const other = await http(`/api/plans/${ids.plan}`, AUTH.customerB);
    assert.equal(other.status, 404);

    const direct = await http("/api/bookings/quote-requests", AUTH.customerA, { method: "POST", body: JSON.stringify({}) });
    assert.equal(direct.status, 403);
    const chat = await http("/api/conversations", AUTH.customerA, { method: "POST", body: JSON.stringify({ vendorId: ids.vendor1 }) });
    assert.equal(chat.status, 403);
    const team = await http("/api/team/plans", AUTH.customerA);
    assert.equal(team.status, 403);
    const teamOk = await http(`/api/team/plans/${ids.plan}`, AUTH.coordinator);
    assert.equal(teamOk.status, 200);
    assert.ok(teamOk.text.includes(String(VENDOR_PRICE)));
    const adminDenied = await http("/api/admin/vendors", AUTH.coordinator);
    assert.equal(adminDenied.status, 403, "coordinators get no reviewer powers");
  });

  test("anon key: public vendor columns only, no contact details or review authors", async () => {
    const asAnon = <T>(sql: string) =>
      prisma.$transaction(async (tx) => {
        await tx.$executeRawUnsafe("SET LOCAL ROLE anon");
        return tx.$queryRawUnsafe<T>(sql);
      });
    const rows = await asAnon<Array<{ businessName: string }>>(`select "businessName" from vendors where id = '${ids.vendor1}'`);
    assert.equal(rows.length, 1);
    for (const col of ["phone", "\"addressLine\"", "\"cnicHash\"", "fields", "lat", "\"ownerUserId\"", "\"suspendedReason\""]) {
      await assert.rejects(asAnon(`select ${col} from vendors limit 1`), /permission denied/, `anon must not read vendors.${col}`);
    }
    await assert.rejects(asAnon(`select "customerUserId" from reviews limit 1`), /permission denied/);
    await assert.rejects(asAnon(`select * from _prisma_migrations limit 1`), /permission denied/);
    // Signed-in users get the same public columns, never contact details.
    await assert.rejects(asUser(ids.customerB!, (tx) => tx.$queryRawUnsafe(`select phone from vendors limit 1`)), /permission denied/);
  });

  test("RLS: vendor cost rows are visible to the team only", async () => {
    const asCustomer = await asUser(ids.customerA!, (tx) => tx.$queryRaw<unknown[]>`SELECT * FROM plan_item_costs`);
    assert.equal(asCustomer.length, 0);
    const ownPlan = await asUser(ids.customerA!, (tx) => tx.$queryRaw<unknown[]>`SELECT id FROM plan_requests`);
    assert.equal(ownPlan.length, 1);
    const otherPlan = await asUser(ids.customerB!, (tx) => tx.$queryRaw<unknown[]>`SELECT id FROM plan_requests`);
    assert.equal(otherPlan.length, 0);
    const asTeam = await asUser(ids.coordinator!, (tx) => tx.$queryRaw<unknown[]>`SELECT * FROM plan_item_costs`);
    assert.ok(asTeam.length >= 2);
  });

  test("search by date hides busy vendors; calendar shows the busy day; launch flags apply", async () => {
    const busyDay = await vendorSvc.listVendors({ city: `e2e-city-${tag}`, date: "2031-03-14", page: 1, pageSize: 50 });
    assert.ok(!busyDay.data.some((v) => v.id === ids.vendor1), "booked venue is hidden on its event day");
    const freeDay = await vendorSvc.listVendors({ city: `e2e-city-${tag}`, date: "2031-03-20", page: 1, pageSize: 50 });
    assert.ok(freeDay.data.some((v) => v.id === ids.vendor1));
    assert.ok(!freeDay.data.some((v) => v.id === ids.vendor4), "non-launched category is hidden");
    const byType = await vendorSvc.listVendors({ city: `e2e-city-${tag}`, eventType: `e2e_type_${tag}`, page: 1, pageSize: 50 });
    assert.ok(byType.data.every((v) => v.category.slug === `mp_venue_${tag}`));

    const cal = await vendorSvc.getVendorCalendar(`mp-venue-${tag}`, "2031-03");
    assert.deepEqual(cal.busyDays, ["2031-03-14"]);
    const pub = await vendorSvc.getVendorBySlug(`mp-venue-${tag}`);
    assert.equal((pub as Record<string, unknown>).addressLine, undefined);
    assert.equal((pub.fields as Record<string, unknown>).privateNote, undefined);
  });

  test("category pricing rules", async () => {
    await assert.rejects(
      vendorSvc.createPackage(ids.owner!, ids.vendor2!, { name: "Stage", pricingMode: "starting_from", priceAmount: 1000 }),
      /can use: on_request/,
    );
    const decor = await vendorSvc.createPackage(ids.owner!, ids.vendor2!, { name: "Stage", pricingMode: "on_request" });
    assert.equal(decor.priceAmount, null);
    const venue = await vendorSvc.createPackage(ids.owner!, ids.vendor3!, { name: "Hall", pricingMode: "starting_from", priceAmount: 250_000_00 });
    assert.equal(venue.priceAmount, 250_000_00n);
    const shown = await vendorSvc.getVendorBySlug(`mp-venue-alt-${tag}`);
    assert.deepEqual(shown.priceDisplay, { mode: "starting_from", from: String(250_000_00), to: null, unit: "per_event", currency: "PKR" });
  });

  test("team completes the event; customer reviews the vendor and Mehflix once", async () => {
    const done = await teamSvc.completePlan(ids.coordinator!, ids.plan!);
    assert.equal(done.status, "completed");
    assert.equal(await prisma.booking.count({ where: { planItem: { planRequestId: ids.plan }, status: "completed" } }), 2);
    const reviewed = await planSvc.reviewMehflix(ids.customerA!, ids.plan!, { rating: 5, text: "Smooth" });
    assert.deepEqual(reviewed.platformReview, { rating: 5, text: "Smooth" });
    await assert.rejects(planSvc.reviewMehflix(ids.customerA!, ids.plan!, { rating: 4 }), /already/);
  });

  test("cancelling well ahead refunds the vendor's share of the advance; Mehflix's booking service is kept", async () => {
    const d = draft({ sessions: [{ key: "d1", name: "Party", date: "2032-06-01", start: "18:00", end: "22:00" }], items: [{ vendorId: ids.vendor1!, sessionKey: "d1" }] });
    const plan = await planSvc.submitPlan(ids.customerA!, ["customer"], d);
    await teamSvc.updateItem(ids.coordinator!, plan.id, plan.items[0]!.id, { vendorStatus: "confirmed", vendorCostMinor: 500_000_00 });
    const sent = await teamSvc.sendProposal(ids.coordinator!, plan.id, { lines: [{ planItemId: plan.items[0]!.id, priceMinor: 500_000_00 }] });
    await planSvc.acceptProposal(ids.customerA!, plan.id, sent.proposals[0]!.id);
    await planSvc.payBookingAmount(ids.customerA!, plan.id, randomUUID());

    // Advance 100,000 = vendor share 50,000 + 10% commission 50,000.
    const quote = await planSvc.cancellationQuote(ids.customerA!, plan.id);
    assert.equal(quote.refundPercent, 100);
    assert.equal(quote.refundMinor, String(50_000_00));
    assert.equal(quote.serviceNonRefundable, true);
    const [first, second] = await Promise.allSettled([
      planSvc.cancelPlan(ids.customerA!, plan.id, "Date changed"),
      planSvc.cancelPlan(ids.customerA!, plan.id, "Date changed"),
    ]);
    const cancelled = first.status === "fulfilled" ? first.value : await planSvc.getMyPlan(ids.customerA!, plan.id);
    if (second.status === "rejected") assert.equal((second.reason as { statusCode?: number }).statusCode, 409);
    assert.equal(cancelled.status, "cancelled");
    assert.equal(cancelled.payment.refundedMinor, String(50_000_00), "refunded once, vendor share only");
    assert.equal(await prisma.refund.count({ where: { planRequestId: plan.id } }), 1);
    assert.equal(await prisma.booking.count({ where: { planItem: { planRequestId: plan.id }, status: "cancelled" } }), 1);
    const po = await prisma.vendorPayout.findFirstOrThrow({ where: { booking: { planItem: { planRequestId: plan.id } } } });
    assert.equal(po.status, "cancelled");
    assert.equal(po.amountMinor, 0n);
    const after = await planSvc.getMyPlan(ids.customerA!, plan.id);
    assert.ok(after.items.every((it) => it.vendorContact === null), "no contacts once cancelled");
  });
  test("team members: only a super admin adds or removes planners", async () => {
    const adminAuth = randomUUID();
    const admin = await prisma.user.create({
      data: { email: `mp-admin-${tag}@test.local`, authUserId: adminAuth, roles: { create: [{ role: "super_admin" }] }, profile: { create: { displayName: "Mp Admin" } } },
    });
    const newbie = `mp-customerB-${tag}@test.local`;
    try {
      // A planner can see the team but not change it.
      assert.equal((await http("/api/team/members", AUTH.coordinator)).status, 200);
      const denied = await http("/api/team/members", AUTH.coordinator, { method: "POST", body: JSON.stringify({ email: newbie }) });
      assert.equal(denied.status, 403);

      const unknown = await http("/api/team/members", adminAuth, { method: "POST", body: JSON.stringify({ email: `nobody-${tag}@test.local` }) });
      assert.equal(unknown.status, 404);
      assert.match(unknown.text, /sign up first/);

      const added = await http("/api/team/members", adminAuth, { method: "POST", body: JSON.stringify({ email: newbie.toUpperCase() }) });
      assert.equal(added.status, 201);
      const member = (JSON.parse(added.text) as { id: string; isPlanner: boolean }[]).find((m) => m.id === ids.customerB);
      assert.ok(member?.isPlanner, "customer B is now a planner");
      // The new planner can open the team desk.
      assert.equal((await http("/api/team/plans", AUTH.customerB)).status, 200);

      const removed = await http(`/api/team/members/${ids.customerB}`, adminAuth, { method: "DELETE" });
      assert.equal(removed.status, 200);
      assert.equal((await http("/api/team/plans", AUTH.customerB)).status, 403);
      assert.equal(await prisma.auditLog.count({ where: { actorUserId: admin.id, action: { in: ["role.grant", "role.revoke"] } } }), 2);
    } finally {
      await prisma.userRole.deleteMany({ where: { userId: ids.customerB!, role: "coordinator" } });
      await prisma.auditLog.deleteMany({ where: { actorUserId: admin.id } });
      await prisma.user.delete({ where: { id: admin.id } });
    }
  });

  test("service levels: managed adds the fixed fee (paid in full with the advance); switching withdraws the open proposal", async () => {
    const adminSvc = await import("../../src/modules/admin/admin.service");
    const FEE = 2_500_000; // Rs 25,000
    const prev = await prisma.platformSetting.findUnique({ where: { key: "management_fee_minor" } });
    const restore = async () => {
      if (prev) await prisma.platformSetting.update({ where: { key: prev.key }, data: { value: prev.value as never } });
      else await prisma.platformSetting.deleteMany({ where: { key: "management_fee_minor" } });
    };
    try {
      // Bad fee values are refused.
      for (const value of [-1, 12.5, "25000"]) {
        await assert.rejects(adminSvc.updatePlatformSetting(ids.coordinator!, "management_fee_minor", value), /management fee/);
      }
      await prisma.platformSetting.deleteMany({ where: { key: "management_fee_minor" } });

      // Event managers belong to managed plans only.
      await assert.rejects(teamSvc.setEventManager(ids.coordinator!, ids.plan!, ids.coordinator!), /full-management plans/);

      const d = draft({ serviceLevel: "managed", sessions: [{ key: "d1", name: "Walima", date: "2033-02-10", start: "19:00", end: "23:00" }], items: [{ vendorId: ids.vendor1!, sessionKey: "d1" }] });
      const plan = await planSvc.submitPlan(ids.customerA!, ["customer"], d);
      assert.equal(plan.serviceLevel, "managed");
      const item = plan.items[0]!.id;
      await teamSvc.updateItem(ids.coordinator!, plan.id, item, { vendorStatus: "confirmed", vendorCostMinor: 400_000_00 });

      // No fee configured: a managed proposal is refused rather than given away.
      await assert.rejects(teamSvc.sendProposal(ids.coordinator!, plan.id, { lines: [{ planItemId: item, priceMinor: 400_000_00 }] }), /management fee/);
      await adminSvc.updatePlatformSetting(ids.coordinator!, "management_fee_minor", FEE);

      const sent = await teamSvc.sendProposal(ids.coordinator!, plan.id, { lines: [{ planItemId: item, priceMinor: 400_000_00 }] });
      const pr = sent.proposals[0]!;
      assert.equal(pr.managementFeeMinor, String(FEE));
      assert.equal(pr.totalMinor, String(400_000_00 + FEE));
      assert.equal(sent.money.bookingAmountMinor, String(80_000_00 + FEE), "20% of the vendors + the whole fee");
      assert.equal(sent.money.vendorPayoutTotalMinor, String(400_000_00 - 40_000_00));

      // Switching to standard withdraws the open proposal; the team re-proposes without the fee.
      const other = await http(`/api/plans/${plan.id}/service-level`, AUTH.customerB, { method: "PUT", body: JSON.stringify({ serviceLevel: "standard" }) });
      assert.equal(other.status, 404);
      const bad = await http(`/api/plans/${plan.id}/service-level`, AUTH.customerA, { method: "PUT", body: JSON.stringify({ serviceLevel: "vip" }) });
      assert.equal(bad.status, 400);
      const switched = await http(`/api/plans/${plan.id}/service-level`, AUTH.customerA, { method: "PUT", body: JSON.stringify({ serviceLevel: "standard" }) });
      assert.equal(switched.status, 200, switched.text);
      const afterSwitch = JSON.parse(switched.text) as { status: string; serviceLevel: string; proposals: Array<{ status: string }> };
      assert.equal(afterSwitch.serviceLevel, "standard");
      assert.equal(afterSwitch.status, "in_review");
      assert.equal(afterSwitch.proposals[0]!.status, "superseded");
      await assert.rejects(planSvc.acceptProposal(ids.customerA!, plan.id, pr.id), /newer proposal|no longer open/);

      // Back to managed, the team proposes again; after accepting the level is locked.
      await planSvc.setServiceLevel(ids.customerA!, plan.id, "managed");
      const again = await teamSvc.sendProposal(ids.coordinator!, plan.id, { lines: [{ planItemId: item, priceMinor: 400_000_00 }] });
      await planSvc.acceptProposal(ids.customerA!, plan.id, again.proposals[0]!.id);
      await assert.rejects(planSvc.setServiceLevel(ids.customerA!, plan.id, "standard"), /after you accept/);
      await teamSvc.setEventManager(ids.coordinator!, plan.id, ids.coordinator!);

      // The advance charged is 20% of the vendors plus the whole fee.
      await planSvc.payBookingAmount(ids.customerA!, plan.id, randomUUID());
      const payment = await prisma.payment.findFirstOrThrow({ where: { planRequestId: plan.id } });
      assert.equal(payment.amount, BigInt(80_000_00 + FEE));
      // The fee goes to its own ledger line; the vendor is owed 20% minus commission.
      const fee = await prisma.ledgerEntry.findFirstOrThrow({ where: { paymentId: payment.id, account: "management_fee" } });
      assert.equal(fee.amount, BigInt(FEE));
      const po = await prisma.vendorPayout.findFirstOrThrow({ where: { booking: { planItem: { planRequestId: plan.id } } } });
      assert.equal(po.amountMinor, BigInt(80_000_00 - 40_000_00));
      // Full management never shares contacts, on either side.
      const view = await planSvc.getMyPlan(ids.customerA!, plan.id);
      assert.equal(view.items[0]!.vendorContact, null);
      assert.equal(view.payment.balancePaidTo, "event_manager");
      const vendorList = JSON.parse((await http("/api/vendor/bookings", AUTH.owner)).text) as Array<{ id: string; customerContact: unknown }>;
      const managedBooking = await prisma.booking.findFirstOrThrow({ where: { planItem: { planRequestId: plan.id } } });
      assert.equal(vendorList.find((b) => b.id === managedBooking.id)!.customerContact, null);
    } finally {
      await restore();
    }
  });
});
