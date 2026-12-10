/**
 * Gives the super_admin role to an existing account. Use it to create the first admin
 * instead of relying on a seeded admin@mehflix.pk.
 *
 *   npx tsx scripts/make-admin.ts you@example.com
 *
 * The person must have signed up and confirmed their email first, so the role can only
 * go to someone who controls that inbox.
 */
import "dotenv/config";
import { PrismaClient } from "@prisma/client";

export class MakeAdminError extends Error {}

export async function grantSuperAdmin(prisma: PrismaClient, rawEmail: string): Promise<{ userId: string; email: string; already: boolean }> {
  const email = rawEmail.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new MakeAdminError(`"${rawEmail}" is not an email address.`);

  const user = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    include: { roles: true },
  });
  if (!user) throw new MakeAdminError(`No Mehflix account uses ${email}. Sign up on the website first, then run this again.`);
  if (!user.authUserId) throw new MakeAdminError(`${email} has never signed in. Sign up and confirm the email first.`);

  // Supabase records when the email was confirmed. Refuse unconfirmed accounts.
  const rows = await prisma.$queryRaw<{ email_confirmed_at: Date | null }[]>`
    SELECT email_confirmed_at FROM auth.users WHERE id = ${user.authUserId}::uuid`;
  if (!rows[0]?.email_confirmed_at) throw new MakeAdminError(`${email} has not confirmed its email address yet.`);

  const already = user.roles.some((r) => r.role === "super_admin");
  if (!already) {
    await prisma.$transaction([
      prisma.userRole.create({ data: { userId: user.id, role: "super_admin" } }),
      prisma.auditLog.create({
        data: { actorUserId: null, action: "role.grant", targetType: "user", targetId: user.id, diff: { role: "super_admin", via: "make-admin script" } },
      }),
    ]);
  }
  return { userId: user.id, email: user.email, already };
}

async function main() {
  const email = process.argv[2];
  if (!email) {
    console.error("Usage: npx tsx scripts/make-admin.ts <email>");
    process.exit(2);
  }
  const prisma = new PrismaClient();
  try {
    const r = await grantSuperAdmin(prisma, email);
    console.log(r.already ? `${r.email} is already a super admin.` : `${r.email} is now a super admin.`);
  } catch (err) {
    console.error(err instanceof MakeAdminError ? err.message : err);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) void main();
