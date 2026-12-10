/**
 * Test sessions for the web e2e suite (apps/web/e2e). Creates or reuses two test-only accounts,
 * a customer and a Mehflix coordinator, and prints HS256 access tokens for them (2 hours).
 * Refuses to run in production. Usage: pnpm e2e:tokens > ../apps/web/e2e/.tokens.json
 */
import "dotenv/config";
import jwt from "jsonwebtoken";
import { Role } from "@prisma/client";
import { prisma } from "../src/config/prisma";

if (process.env.NODE_ENV === "production") {
  console.error("e2e:tokens is for local and test databases only.");
  process.exit(1);
}

const ACCOUNTS = {
  customer: { email: "e2e.customer@mehflix.test", authUserId: "00000000-0000-4000-8000-0000000e2e01", name: "E2E Customer", phone: null, role: Role.customer },
  coordinator: { email: "e2e.coordinator@mehflix.test", authUserId: "00000000-0000-4000-8000-0000000e2e02", name: "E2E Planner", phone: "+923000000202", role: Role.coordinator },
} as const;

async function main() {
  const out: Record<string, unknown> = {};
  for (const [key, a] of Object.entries(ACCOUNTS)) {
    const user = await prisma.user.upsert({
      where: { email: a.email },
      update: { authUserId: a.authUserId },
      create: { email: a.email, authUserId: a.authUserId, phone: a.phone },
    });
    await prisma.userRole.upsert({ where: { userId_role: { userId: user.id, role: a.role } }, update: {}, create: { userId: user.id, role: a.role } });
    await prisma.profile.upsert({ where: { userId: user.id }, update: {}, create: { userId: user.id, displayName: a.name } });
    const token = jwt.sign({ sub: a.authUserId, email: a.email, role: "authenticated", aud: "authenticated" }, process.env.SUPABASE_JWT_SECRET!, {
      algorithm: "HS256",
      expiresIn: "2h",
    });
    out[key] = { token, user: { id: user.id, email: a.email, phone: user.phone, displayName: a.name, roles: [a.role] } };
  }
  // A correctly signed, expired token lets route-guard tests distinguish expiry
  // handling from a malformed token or bad signature.
  out.expiredToken = jwt.sign(
    { sub: ACCOUNTS.customer.authUserId, email: ACCOUNTS.customer.email, role: "authenticated", aud: "authenticated" },
    process.env.SUPABASE_JWT_SECRET!,
    { algorithm: "HS256", expiresIn: "-1s" },
  );
  process.stdout.write(JSON.stringify(out));
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  process.exit(1);
});
