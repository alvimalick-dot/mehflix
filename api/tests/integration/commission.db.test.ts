/** Step 1: per-vendor commission, set by a super admin, never shown to customers. */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import jwt from "jsonwebtoken";
import { PrismaClient } from "@prisma/client";

const enabled = process.env.RUN_DB_TESTS === "1";
const reason = "set RUN_DB_TESTS=1 and start the local database to run commission tests";

let prisma: PrismaClient;
let server: Server | undefined;
let base = "";
const tag = randomUUID().slice(0, 8);
const AUTH = { admin: randomUUID(), reviewer: randomUUID(), customer: randomUUID(), owner: randomUUID() };
const ids: Record<string, string> = {};
const slug = `comm-hall-${tag}`;

function token(sub: string) {
  return jwt.sign({ sub, role: "authenticated", aud: "authenticated" }, process.env.SUPABASE_JWT_SECRET!, { algorithm: "HS256", expiresIn: "10m" });
}

async function http(path: string, who: string | null, init: RequestInit = {}) {
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: { ...(who ? { Authorization: `Bearer ${token(who)}` } : {}), "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  return { status: res.status, text: await res.text() };
}

const setCommission = (who: string, body: unknown) =>
  http(`/api/admin/vendors/${ids.vendor}/commission`, who, { method: "PUT", body: JSON.stringify(body) });

/** A signed-in user talking to Supabase directly (REST), not through the API. */
async function asSignedIn<T>(userId: string, sql: string): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET LOCAL ROLE authenticated");
    await tx.$queryRaw`SELECT set_config('request.jwt.claim.sub', ${userId}, true)`;
    return tx.$queryRawUnsafe<T>(sql);
  });
}

async function asAnon<T>(sql: string): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET LOCAL ROLE anon");
    return tx.$queryRawUnsafe<T>(sql);
  });
}

before(async () => {
  if (!enabled) return;
  prisma = new PrismaClient();
  const mk = (key: keyof typeof AUTH, role: "super_admin" | "reviewer" | "customer" | "vendor") =>
    prisma.user.create({ data: { email: `comm-${key}-${tag}@test.local`, authUserId: AUTH[key], roles: { create: [{ role }] } } });
  const [admin, reviewer, customer, owner] = await Promise.all([mk("admin", "super_admin"), mk("reviewer", "reviewer"), mk("customer", "customer"), mk("owner", "vendor")]);
  Object.assign(ids, { admin: admin.id, reviewer: reviewer.id, customer: customer.id, owner: owner.id });
  const city = await prisma.city.create({ data: { slug: `comm-city-${tag}`, name: `Comm City ${tag}`, isActive: true, isLaunchEnabled: true } });
  const cat = await prisma.vendorCategory.create({ data: { slug: `comm_cat_${tag}`, name: "Comm Venues", isActive: true, isLaunchEnabled: true } });
  Object.assign(ids, { city: city.id, cat: cat.id });
  const vendor = await prisma.vendor.create({
    data: {
      ownerUserId: owner.id, categoryId: cat.id, cityId: city.id, businessName: `Rate Test Hall ${tag}`, slug,
      verificationStatus: "approved", trustTier: "verified", fields: {},
    },
  });
  ids.vendor = vendor.id;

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
    const users = [ids.admin, ids.reviewer, ids.customer, ids.owner].filter(Boolean) as string[];
    await prisma.auditLog.deleteMany({ where: { actorUserId: { in: users } } });
    await prisma.vendor.deleteMany({ where: { id: ids.vendor } });
    await prisma.vendorCategory.deleteMany({ where: { id: ids.cat } });
    await prisma.city.deleteMany({ where: { id: ids.city } });
    await prisma.user.deleteMany({ where: { id: { in: users } } });
  } finally {
    await prisma.$disconnect();
  }
});

describe("vendor commission", { skip: !enabled ? reason : false }, () => {
  test("an approved vendor without a commission is not live anywhere", async () => {
    assert.equal((await http(`/api/vendors/${slug}`, null)).status, 404);
    const search = await http(`/api/vendors?q=${encodeURIComponent(`Rate Test Hall ${tag}`)}`, null);
    assert.equal(search.status, 200);
    assert.ok(!search.text.includes(ids.vendor!), "hidden from search");
    const pub = await asAnon<Array<{ id: string }>>(`select id from vendors where id = '${ids.vendor}'`);
    assert.equal(pub.length, 0, "hidden from the public catalogue (RLS)");
  });

  test("only a super admin sets it; customers, vendors and reviewers can't", async () => {
    for (const who of [AUTH.reviewer, AUTH.customer, AUTH.owner]) {
      assert.equal((await setCommission(who, { commissionBps: 1000 })).status, 403);
    }
    assert.equal((await http(`/api/admin/vendors/${ids.vendor}/commission`, null, { method: "PUT", body: "{}" })).status, 401);
    assert.equal((await prisma.vendor.findUniqueOrThrow({ where: { id: ids.vendor } })).commissionBps, null);
  });

  test("bad values are refused, including more than the advance", async () => {
    for (const body of [{ commissionBps: -1 }, { commissionBps: 12.5 }, { commissionBps: "1000" }, { commissionBps: 10_001 }, { commissionBps: 1000, extra: 1 }, {}]) {
      assert.equal((await setCommission(AUTH.admin, body)).status, 400, JSON.stringify(body));
    }
    const pct = (await prisma.platformSetting.findUnique({ where: { key: "protected_advance_percent" } }))?.value ?? 20;
    const tooHigh = await setCommission(AUTH.admin, { commissionBps: Number(pct) * 100 + 1 });
    assert.equal(tooHigh.status, 422);
    assert.match(tooHigh.text, /can't be more than/);
  });

  test("a super admin sets a rate per vendor; it's audited and the vendor goes live", async () => {
    const res = await setCommission(AUTH.admin, { commissionBps: 1250 });
    assert.equal(res.status, 200, res.text);
    const row = await prisma.vendor.findUniqueOrThrow({ where: { id: ids.vendor } });
    assert.equal(row.commissionBps, 1250);
    assert.equal(row.commissionSetByUserId, ids.admin);
    const log = await prisma.auditLog.findFirst({ where: { actorUserId: ids.admin, action: "vendor.commission", targetId: ids.vendor } });
    assert.ok(log, "audit entry written");

    assert.equal((await http(`/api/vendors/${slug}`, null)).status, 200);
    const pub = await asAnon<Array<{ id: string }>>(`select id from vendors where id = '${ids.vendor}'`);
    assert.equal(pub.length, 1);
  });

  test("customers and the public key never see the commission; the owner does", async () => {
    const pubJson = await http(`/api/vendors/${slug}`, AUTH.customer);
    assert.ok(!/commission/i.test(pubJson.text), "public vendor JSON has no commission");
    const search = await http(`/api/vendors?q=${encodeURIComponent(`Rate Test Hall ${tag}`)}`, AUTH.customer);
    assert.ok(search.text.includes(ids.vendor!) && !/commission/i.test(search.text));
    await assert.rejects(asAnon(`select "commissionBps" from vendors limit 1`), /permission denied/);

    const own = await http("/api/vendors/me/profile", AUTH.owner);
    assert.equal(own.status, 200, own.text);
    assert.equal(JSON.parse(own.text).commissionBps, 1250);
  });

  test("the advance can't be lowered below a vendor's commission, and only a super admin changes it", async () => {
    const body = JSON.stringify({ value: 10 });
    assert.equal((await http("/api/admin/settings/protected_advance_percent", AUTH.reviewer, { method: "PATCH", body })).status, 403);
    const res = await http("/api/admin/settings/protected_advance_percent", AUTH.admin, { method: "PATCH", body });
    assert.equal(res.status, 422);
    assert.match(res.text, new RegExp(`Rate Test Hall ${tag}`));
    for (const value of [0, -5, 101, "20"]) {
      const bad = await http("/api/admin/settings/protected_advance_percent", AUTH.admin, { method: "PATCH", body: JSON.stringify({ value }) });
      assert.equal(bad.status, 400, String(value));
    }
  });

  test("signed-in users can't write anything directly or read commission columns", async () => {
    const denied = /permission denied/;
    // The vendor owner can't approve itself or change its commission behind the API's back.
    await assert.rejects(asSignedIn(ids.owner!, `update vendors set "commissionBps" = 0, "verificationStatus" = 'approved' where id = '${ids.vendor}'`), denied);
    await assert.rejects(asSignedIn(ids.customer!, `update users set status = 'active' where id = '${ids.customer}'`), denied);
    await assert.rejects(asSignedIn(ids.customer!, `update bookings set "agreedAmount" = 1`), denied);
    await assert.rejects(asSignedIn(ids.customer!, `insert into events ("id", "customerUserId", "title", "updatedAt") values (gen_random_uuid(), '${ids.customer}', 'x', now())`), denied);
    await assert.rejects(asSignedIn(ids.customer!, `delete from notifications`), denied);
    await assert.rejects(asAnon(`update vendors set "businessName" = 'x'`), denied);
    for (const sql of [`select "commissionMinor" from bookings`, `select "commissionBps" from proposal_lines`]) {
      await assert.rejects(asSignedIn(ids.customer!, sql), denied, sql);
    }
    // Ordinary reads of their own rows still work.
    await asSignedIn(ids.customer!, `select id, status, "agreedAmount" from bookings`);
    const row = await prisma.vendor.findUniqueOrThrow({ where: { id: ids.vendor } });
    assert.equal(row.commissionBps, 1250, "unchanged");
  });
});
