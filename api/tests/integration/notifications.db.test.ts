import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import { PrismaClient } from "@prisma/client";
import { env } from "../../src/config/env";
import { createApp } from "../../src/app";

const enabled = process.env.RUN_DB_TESTS === "1";
const skipReason = "set RUN_DB_TESTS=1 and start the local database to test notification devices";
const prisma = new PrismaClient();
const tag = randomUUID().slice(0, 8);
const expoToken = "ExponentPushToken[notification-device-test-123456]";

let server: Server | undefined;
let baseUrl = "";
let ownerA: { id: string; authUserId: string };
let ownerB: { id: string; authUserId: string };

const token = (sub: string) => jwt.sign(
  { sub, role: "authenticated", exp: Math.floor(Date.now() / 1000) + 3600 },
  env.SUPABASE_JWT_SECRET,
  { algorithm: "HS256" },
);

async function request(path: string, user?: { authUserId: string }, method = "GET", body?: unknown) {
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(user ? { Authorization: `Bearer ${token(user.authUserId)}` } : {}),
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

before(async () => {
  if (!enabled) return;
  const [a, b] = await Promise.all([
    prisma.user.create({ data: { email: `notification-a-${tag}@test.local`, authUserId: randomUUID() } }),
    prisma.user.create({ data: { email: `notification-b-${tag}@test.local`, authUserId: randomUUID() } }),
  ]);
  ownerA = a;
  ownerB = b;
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
  await prisma.notificationDevice.deleteMany({ where: { userId: { in: [ownerA.id, ownerB.id] } } });
  await prisma.user.deleteMany({ where: { id: { in: [ownerA.id, ownerB.id] } } });
  await prisma.$disconnect();
});

describe("notification devices", { skip: !enabled ? skipReason : false }, () => {
  test("requires auth, validates input, reassigns tokens, and only unregisters the current user's device", async () => {
    const unauthorized = await request("/api/notifications/devices", undefined, "POST", {
      token: expoToken,
      platform: "ios",
    });
    assert.equal(unauthorized.status, 401);

    const invalid = await request("/api/notifications/devices", ownerA, "POST", {
      token: "not-an-expo-token",
      platform: "web",
    });
    assert.equal(invalid.status, 400);

    const registered = await request("/api/notifications/devices", ownerA, "POST", {
      token: expoToken,
      platform: "ios",
    });
    assert.equal(registered.status, 200);
    assert.deepEqual(await registered.json(), { registered: true });

    const reassigned = await request("/api/notifications/devices", ownerB, "POST", {
      token: expoToken,
      platform: "android",
    });
    assert.equal(reassigned.status, 200);
    const stored = await prisma.notificationDevice.findUnique({ where: { token: expoToken } });
    assert.equal(stored?.userId, ownerB.id);
    assert.equal(stored?.platform, "android");

    const wrongOwnerDelete = await request("/api/notifications/devices", ownerA, "DELETE", {
      token: expoToken,
    });
    assert.deepEqual(await wrongOwnerDelete.json(), { removed: false });
    assert.ok(await prisma.notificationDevice.findUnique({ where: { token: expoToken } }));

    const removed = await request("/api/notifications/devices", ownerB, "DELETE", {
      token: expoToken,
    });
    assert.deepEqual(await removed.json(), { removed: true });
    assert.equal(await prisma.notificationDevice.findUnique({ where: { token: expoToken } }), null);
  });
});
