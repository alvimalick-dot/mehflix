/**
 * Part 2, B: every bad token gets 401, and each role gets 403 on the other roles' areas.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID, generateKeyPairSync } from "node:crypto";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import jwt from "jsonwebtoken";
import { PrismaClient } from "@prisma/client";

const enabled = process.env.RUN_DB_TESTS === "1";

describe("API authentication and role boundaries", { skip: enabled ? false : "set RUN_DB_TESTS=1 and start the local database" }, () => {
  let prisma: PrismaClient;
  let server: Server | undefined;
  let base = "";
  const tag = randomUUID().slice(0, 8);
  const users: Record<string, { authUserId: string; id?: string }> = {
    customer: { authUserId: randomUUID() },
    vendor: { authUserId: randomUUID() },
    coordinator: { authUserId: randomUUID() },
    reviewer: { authUserId: randomUUID() },
  };

  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const claims = (sub: string) => ({ sub, role: "authenticated", aud: "authenticated", exp: Math.floor(Date.now() / 1000) + 600 });
  const good = (who: string) => jwt.sign(claims(users[who]!.authUserId), process.env.SUPABASE_JWT_SECRET!, { algorithm: "HS256" });

  async function get(path: string, authorization?: string) {
    const res = await fetch(`${base}${path}`, { headers: authorization ? { Authorization: authorization } : {} });
    return res.status;
  }

  before(async () => {
    prisma = new PrismaClient();
    for (const [role, u] of Object.entries(users)) {
      const row = await prisma.user.create({
        data: { email: `apiauth-${role}-${tag}@test.local`, authUserId: u.authUserId, roles: { create: [{ role: role as never }] } },
      });
      u.id = row.id;
    }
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

  test("missing, malformed, expired, tampered, unsigned and key-confused tokens get 401", async () => {
    const sub = users.customer!.authUserId;
    const expired = jwt.sign({ ...claims(sub), exp: Math.floor(Date.now() / 1000) - 60 }, process.env.SUPABASE_JWT_SECRET!, { algorithm: "HS256" });
    const wrongSecret = jwt.sign(claims(sub), "not-the-real-secret-but-long-enough-123", { algorithm: "HS256" });
    const [h, p] = good("customer").split(".");
    const tampered = `${h}.${b64({ ...claims(users.coordinator!.authUserId) })}.${good("customer").split(".")[2]}`;
    const unsigned = `${b64({ alg: "none", typ: "JWT" })}.${b64(claims(sub))}.`;
    const { privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
    const unknownKid = jwt.sign(claims(sub), privateKey, { algorithm: "ES256", keyid: `made-up-${tag}` });
    const rsaNoKid = jwt.sign(claims(sub), generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey, { algorithm: "RS256" });

    const cases: Record<string, string | undefined> = {
      "no token": undefined,
      "not a JWT": "Bearer not-a-jwt",
      "no Bearer prefix": good("customer"),
      expired: `Bearer ${expired}`,
      "wrong secret": `Bearer ${wrongSecret}`,
      "payload changed": `Bearer ${tampered}`,
      "alg none": `Bearer ${unsigned}`,
      "unknown key id": `Bearer ${unknownKid}`,
      "RS256 without key id": `Bearer ${rsaNoKid}`,
      "header only": `Bearer ${h}.${p}`,
    };
    for (const [name, header] of Object.entries(cases)) {
      for (const path of ["/api/auth/me", "/api/plans", "/api/team/plans", "/api/vendor/requests"]) {
        assert.equal(await get(path, header), 401, `${name} on ${path}`);
      }
    }
  });

  test("each role is refused (403) outside its own area", async () => {
    const areas: Record<string, string[]> = {
      team: ["/api/team/plans", "/api/team/members"],
      admin: ["/api/admin/verification/queue", "/api/admin/users"],
    };
    const allowed: Record<string, string[]> = { customer: [], vendor: [], coordinator: ["team"], reviewer: ["admin"] };
    for (const who of Object.keys(users)) {
      for (const [area, paths] of Object.entries(areas)) {
        if (allowed[who]!.includes(area)) continue;
        for (const path of paths) {
          const status = await get(path, `Bearer ${good(who)}`);
          assert.equal(status, 403, `${who} on ${path}`);
        }
      }
    }
    // Vendor-only area: no vendor profile → refused for everyone else.
    for (const who of ["customer", "coordinator", "reviewer"]) {
      const status = await get("/api/vendor/requests", `Bearer ${good(who)}`);
      assert.ok(status === 403 || status === 404, `${who} on /api/vendor/requests got ${status}`);
    }
  });
});
