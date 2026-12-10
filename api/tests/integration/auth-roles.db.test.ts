/**
 * Fix 5: signing up or syncing an account can never grant staff roles, and can never
 * take over an existing account.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import jwt from "jsonwebtoken";
import { PrismaClient } from "@prisma/client";

const enabled = process.env.RUN_DB_TESTS === "1";
const reason = "set RUN_DB_TESTS=1 and start the local database to run auth role tests";

describe("self-service sign-up cannot grant power or take over accounts", { skip: enabled ? false : reason }, () => {
  let prisma: PrismaClient;
  let server: Server | undefined;
  let base = "";
  const tag = randomUUID().slice(0, 8);
  const email = (k: string) => `authroles-${k}-${tag}@test.local`;

  function token(sub: string, mail: string) {
    return jwt.sign({ sub, email: mail, role: "authenticated", aud: "authenticated" }, process.env.SUPABASE_JWT_SECRET!, {
      algorithm: "HS256",
      expiresIn: "10m",
    });
  }

  async function sync(sub: string, mail: string, body: unknown) {
    const res = await fetch(`${base}/api/auth/sync`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token(sub, mail)}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return { status: res.status, json: (await res.json().catch(() => ({}))) as Record<string, unknown> };
  }

  async function rolesOf(mail: string) {
    const u = await prisma.user.findFirst({ where: { email: mail }, include: { roles: true } });
    return u ? u.roles.map((r) => r.role).sort() : null;
  }

  before(async () => {
    prisma = new PrismaClient();
    process.env.NODE_ENV = "test";
    const { createApp } = (await import("../../src/app.js")) as typeof import("../../src/app.js");
    const listening = createApp().listen(0);
    server = listening;
    await new Promise<void>((r) => listening.once("listening", () => r()));
    base = `http://127.0.0.1:${(listening.address() as AddressInfo).port}`;
  });

  after(async () => {
    if (server) await new Promise<void>((r) => server!.close(() => r()));
    if (!prisma) return;
    await prisma.user.deleteMany({ where: { email: { contains: `-${tag}@` } } });
    await prisma.$disconnect();
  });

  test("register and sync reject staff roles", async () => {
    for (const role of ["super_admin", "coordinator", "reviewer"]) {
      const reg = await fetch(`${base}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email(`reg-${role}`), password: "Str0ng-pass-123", displayName: "Tester", role }),
      });
      assert.equal(reg.status, 400, `register with role ${role}`);
      assert.equal(await rolesOf(email(`reg-${role}`)), null, "no account created");

      const s = await sync(randomUUID(), email(`sync-${role}`), { role });
      assert.equal(s.status, 400, `sync with role ${role}`);
      assert.equal(await rolesOf(email(`sync-${role}`)), null);
    }
  });

  test("extra fields such as roles or isAdmin are ignored", async () => {
    const s = await sync(randomUUID(), email("extra"), {
      role: "customer",
      roles: ["super_admin"],
      isAdmin: true,
      displayName: "Extra Fields",
    });
    assert.equal(s.status, 200);
    assert.deepEqual(await rolesOf(email("extra")), ["customer"]);
    assert.deepEqual(s.json.roles, ["customer"]);
  });

  test("syncing again with another role never changes an existing account's roles", async () => {
    const sub = randomUUID();
    assert.equal((await sync(sub, email("same"), { role: "customer" })).status, 200);
    assert.equal((await sync(sub, email("same"), { role: "vendor" })).status, 200);
    assert.deepEqual(await rolesOf(email("same")), ["customer"]);
  });

  test("a second login using an existing account's email cannot take it over", async () => {
    const owner = randomUUID();
    const victim = await prisma.user.create({
      data: { email: email("victim"), authUserId: owner, roles: { create: [{ role: "coordinator" }] } },
    });
    const attacker = await sync(randomUUID(), email("victim").toUpperCase(), { role: "customer" });
    assert.equal(attacker.status, 409);
    const after = await prisma.user.findUniqueOrThrow({ where: { id: victim.id }, include: { roles: true } });
    assert.equal(after.authUserId, owner, "still linked to the real owner");
    assert.deepEqual(after.roles.map((r) => r.role), ["coordinator"]);
  });

  test("in production an unclaimed staff record cannot be claimed by signing up", async () => {
    const seeded = await prisma.user.create({ data: { email: email("seeded-admin"), roles: { create: [{ role: "super_admin" }] } } });
    const prev = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    try {
      const s = await sync(randomUUID(), email("seeded-admin"), { role: "customer" });
      assert.equal(s.status, 403);
    } finally {
      process.env.NODE_ENV = prev;
    }
    const after = await prisma.user.findUniqueOrThrow({ where: { id: seeded.id } });
    assert.equal(after.authUserId, null, "still unclaimed");

    // An unclaimed customer record (no staff roles) can still be activated.
    await prisma.user.create({ data: { email: email("invited"), roles: { create: [{ role: "customer" }] } } });
    process.env.NODE_ENV = "production";
    try {
      assert.equal((await sync(randomUUID(), email("invited"), { role: "customer" })).status, 200);
    } finally {
      process.env.NODE_ENV = prev;
    }
  });
});
