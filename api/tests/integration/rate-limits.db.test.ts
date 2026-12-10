/** Part 2, I: rate limits on plan sends, chat and search, without blocking the website. */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import type { Request } from "express";
import jwt from "jsonwebtoken";
import { PrismaClient } from "@prisma/client";
import { accountKey, fromWebsite, websiteSharedRead } from "../../src/middleware/rateLimit";

const KEY = "w".repeat(40);

function fakeReq(method: string, headers: Record<string, string>, auth?: { userId: string }): Request {
  const lower = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
  return { method, ip: "10.0.0.1", headers: lower, header: (n: string) => lower[n.toLowerCase()], auth } as unknown as Request;
}

describe("website requests and account buckets", () => {
  test("only a request with the right key counts as the website", () => {
    assert.equal(fromWebsite(fakeReq("GET", { "X-Mehflix-Proxy-Key": KEY }), KEY), true);
    assert.equal(fromWebsite(fakeReq("GET", { "X-Mehflix-Proxy-Key": "x".repeat(40) }), KEY), false);
    assert.equal(fromWebsite(fakeReq("GET", { "X-Mehflix-Proxy-Key": KEY }), undefined), false);
  });

  test("only the website's cached public reads skip per-visitor limits", () => {
    assert.equal(websiteSharedRead(fakeReq("GET", { "X-Mehflix-Proxy-Key": KEY }), KEY), true);
    // A visitor-specific call, a signed-in call, a write, or no key: limited as usual.
    assert.equal(websiteSharedRead(fakeReq("GET", { "X-Mehflix-Proxy-Key": KEY, "X-Mehflix-Client-Ip": "203.0.113.5" }), KEY), false);
    assert.equal(websiteSharedRead(fakeReq("GET", { "X-Mehflix-Proxy-Key": KEY, Authorization: "Bearer abc" }), KEY), false);
    assert.equal(websiteSharedRead(fakeReq("POST", { "X-Mehflix-Proxy-Key": KEY }), KEY), false);
    assert.equal(websiteSharedRead(fakeReq("GET", {}), KEY), false);
  });

  test("after sign-in, the bucket is the account, not the token", () => {
    const a = accountKey(fakeReq("POST", { Authorization: "Bearer token-one-xxxxxxxxxxxxxxxx" }, { userId: "u1" }));
    const b = accountKey(fakeReq("POST", { Authorization: "Bearer token-two-xxxxxxxxxxxxxxxx" }, { userId: "u1" }));
    assert.equal(a, b);
    assert.equal(a, "u:u1");
  });
});

const enabled = process.env.RUN_DB_TESTS === "1";
describe("plan send limit over HTTP", { skip: enabled ? false : "set RUN_DB_TESTS=1 and start the local database" }, () => {
  let prisma: PrismaClient;
  let server: Server | undefined;
  let base = "";
  const authUserId = randomUUID();
  const email = `ratelimit-${authUserId.slice(0, 8)}@test.local`;

  before(async () => {
    prisma = new PrismaClient();
    await prisma.user.create({ data: { email, authUserId, roles: { create: [{ role: "customer" }] } } });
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
    await prisma.user.deleteMany({ where: { email } });
    await prisma.$disconnect();
  });

  test("the 11th plan send in an hour is refused, even with fresh tokens", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) {
      // A new token every time: refreshing the login must not reset the limit.
      const token = jwt.sign({ sub: authUserId, email, role: "authenticated", aud: "authenticated", n: i }, process.env.SUPABASE_JWT_SECRET!, {
        algorithm: "HS256",
        expiresIn: "10m",
      });
      const res = await fetch(`${base}/api/plans`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: "{}", // invalid on purpose: counted, nothing created
      });
      statuses.push(res.status);
    }
    assert.deepEqual(statuses.slice(0, 10), Array(10).fill(400));
    assert.equal(statuses[10], 429);
    assert.equal(await prisma.planRequest.count({ where: { customer: { email } } }), 0);
  });
});
