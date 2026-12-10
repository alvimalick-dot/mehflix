/**
 * Removes the seeded demo accounts, vendors and packages from a database.
 *
 *   npx tsx scripts/remove-demo-data.ts            # dry run: prints what it would do
 *   npx tsx scripts/remove-demo-data.ts --confirm  # deletes
 *
 * Safety rules:
 * - Anything linked to plans, bookings, payments or reviews is KEPT and listed, so no
 *   real customer history is ever deleted. Sort those out by hand.
 * - An account someone has signed in to (it has a Supabase login) is KEPT and flagged:
 *   it may be yours (for example you claimed admin@mehflix.pk) or someone else's.
 *   Demo staff roles (super_admin, reviewer, coordinator) are removed from it with
 *   --confirm, so a stranger who claimed one loses those powers.
 */
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { DEMO_ACCOUNT_EMAILS, DEMO_COMPANY_SLUGS, DEMO_VENDOR_SLUGS } from "../prisma/demo-data";

export type DemoTargets = { emails: readonly string[]; vendorSlugs: readonly string[]; companySlugs: readonly string[] };

export const DEFAULT_TARGETS: DemoTargets = {
  emails: DEMO_ACCOUNT_EMAILS,
  vendorSlugs: DEMO_VENDOR_SLUGS,
  companySlugs: DEMO_COMPANY_SLUGS,
};

const STAFF_ROLES = ["super_admin", "reviewer", "coordinator"] as const;

export type RemovalPlan = {
  deleteVendors: { id: string; slug: string }[];
  keepVendors: { slug: string; reason: string }[];
  deleteCompanies: { id: string; slug: string }[];
  deleteUsers: { id: string; email: string }[];
  keepUsers: { email: string; reason: string }[];
  /** Claimed accounts: kept, but demo staff roles are stripped on --confirm. */
  claimedUsers: { id: string; email: string; staffRoles: string[] }[];
};

export async function planRemoval(prisma: PrismaClient, targets: DemoTargets = DEFAULT_TARGETS): Promise<RemovalPlan> {
  const plan: RemovalPlan = { deleteVendors: [], keepVendors: [], deleteCompanies: [], deleteUsers: [], keepUsers: [], claimedUsers: [] };

  const vendors = await prisma.vendor.findMany({ where: { slug: { in: [...targets.vendorSlugs] } }, select: { id: true, slug: true } });
  const keptVendorOwners = new Set<string>();
  for (const v of vendors) {
    const [bookings, planItems, reviews, quotes, inquiries, shortlists, quoteRequests] = await Promise.all([
      prisma.booking.count({ where: { vendorId: v.id } }),
      prisma.planItem.count({ where: { vendorId: v.id } }),
      prisma.review.count({ where: { vendorId: v.id } }),
      prisma.quote.count({ where: { vendorId: v.id } }),
      prisma.inquiry.count({ where: { vendorId: v.id } }),
      prisma.eventShortlist.count({ where: { vendorId: v.id } }),
      prisma.quoteRequestVendor.count({ where: { vendorId: v.id } }),
    ]);
    const links = [
      bookings && `${bookings} booking(s)`,
      planItems && `${planItems} plan item(s)`,
      reviews && `${reviews} review(s)`,
      quotes + inquiries + shortlists + quoteRequests && "old quote/inquiry records",
    ].filter(Boolean);
    if (links.length) {
      plan.keepVendors.push({ slug: v.slug, reason: `linked to ${links.join(", ")}` });
      const owner = await prisma.vendor.findUnique({ where: { id: v.id }, select: { ownerUserId: true } });
      if (owner) keptVendorOwners.add(owner.ownerUserId);
    } else {
      plan.deleteVendors.push(v);
    }
  }

  const companies = await prisma.company.findMany({ where: { slug: { in: [...targets.companySlugs] } }, select: { id: true, slug: true } });
  plan.deleteCompanies.push(...companies);

  const users = await prisma.user.findMany({
    where: { email: { in: [...targets.emails], mode: "insensitive" } },
    select: { id: true, email: true, authUserId: true, roles: { select: { role: true } } },
  });
  for (const u of users) {
    if (u.authUserId) {
      const staffRoles = u.roles.map((r) => r.role).filter((r) => (STAFF_ROLES as readonly string[]).includes(r));
      plan.claimedUsers.push({ id: u.id, email: u.email, staffRoles });
      continue;
    }
    const [plans, bookings, payments, reviews, otherVendors, events] = await Promise.all([
      prisma.planRequest.count({ where: { customerUserId: u.id } }),
      prisma.booking.count({ where: { customerUserId: u.id } }),
      prisma.payment.count({ where: { OR: [{ plan: { customerUserId: u.id } }, { booking: { customerUserId: u.id } }] } }),
      prisma.review.count({ where: { customerUserId: u.id } }),
      prisma.vendor.count({ where: { ownerUserId: u.id, slug: { notIn: plan.deleteVendors.map((v) => v.slug) } } }),
      prisma.event.count({ where: { customerUserId: u.id } }),
    ]);
    const links = [
      plans && `${plans} plan(s)`,
      bookings && `${bookings} booking(s)`,
      payments && `${payments} payment(s)`,
      reviews && `${reviews} review(s)`,
      events && `${events} event(s)`,
      (otherVendors || keptVendorOwners.has(u.id)) && "owns a vendor that is kept",
    ].filter(Boolean);
    if (links.length) plan.keepUsers.push({ email: u.email, reason: `linked to ${links.join(", ")}` });
    else plan.deleteUsers.push({ id: u.id, email: u.email });
  }
  return plan;
}

export type RemovalResult = { failed: { what: string; reason: string }[] };

/** Each vendor, company and account is deleted in its own transaction: all of it or none. */
export async function applyRemoval(prisma: PrismaClient, plan: RemovalPlan): Promise<RemovalResult> {
  const failed: RemovalResult["failed"] = [];
  const attempt = async (what: string, fn: (tx: Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0]) => Promise<unknown>) => {
    try {
      await prisma.$transaction(fn);
    } catch (err) {
      failed.push({ what, reason: err instanceof Error ? err.message.split("\n").filter(Boolean).pop() ?? err.message : String(err) });
    }
  };

  for (const v of plan.deleteVendors) {
    await attempt(`vendor ${v.slug}`, async (tx) => {
      await tx.favourite.deleteMany({ where: { vendorId: v.id } });
      await tx.package.deleteMany({ where: { vendorId: v.id } });
      await tx.availability.deleteMany({ where: { vendorId: v.id } });
      await tx.vendor.delete({ where: { id: v.id } });
    });
  }
  for (const c of plan.deleteCompanies) {
    await attempt(`company ${c.slug}`, (tx) => tx.company.delete({ where: { id: c.id } }));
  }
  for (const u of plan.deleteUsers) {
    await attempt(`account ${u.email}`, async (tx) => {
      await tx.platformSetting.updateMany({ where: { updatedByUserId: u.id }, data: { updatedByUserId: null } });
      await tx.auditLog.updateMany({ where: { actorUserId: u.id }, data: { actorUserId: null } });
      await tx.notification.deleteMany({ where: { userId: u.id } });
      await tx.favourite.deleteMany({ where: { customerUserId: u.id } });
      await tx.user.delete({ where: { id: u.id } });
    });
  }
  for (const c of plan.claimedUsers) {
    if (!c.staffRoles.length) continue;
    await attempt(`staff roles of ${c.email}`, async (tx) => {
      await tx.userRole.deleteMany({ where: { userId: c.id, role: { in: c.staffRoles as never[] } } });
      await tx.auditLog.create({
        data: { actorUserId: null, action: "role.revoke", targetType: "user", targetId: c.id, diff: { roles: c.staffRoles, reason: "remove-demo-data" } },
      });
    });
  }
  return { failed };
}

function printPlan(plan: RemovalPlan, confirm: boolean) {
  const verb = confirm ? "Deleted" : "Would delete";
  console.log(`${verb} ${plan.deleteVendors.length} vendor(s): ${plan.deleteVendors.map((v) => v.slug).join(", ") || "-"}`);
  console.log(`${verb} ${plan.deleteCompanies.length} company(ies): ${plan.deleteCompanies.map((c) => c.slug).join(", ") || "-"}`);
  console.log(`${verb} ${plan.deleteUsers.length} account(s): ${plan.deleteUsers.map((u) => u.email).join(", ") || "-"}`);
  for (const v of plan.keepVendors) console.log(`KEPT vendor ${v.slug}: ${v.reason}`);
  for (const u of plan.keepUsers) console.log(`KEPT account ${u.email}: ${u.reason}`);
  for (const c of plan.claimedUsers) {
    const roles = c.staffRoles.length ? `${confirm ? "removed" : "would remove"} staff roles ${c.staffRoles.join(", ")}` : "no staff roles";
    console.log(`CHECK account ${c.email}: someone has signed in to it; kept, ${roles}. If it is not yours, delete it in Supabase Auth.`);
  }
  if (!confirm) console.log("\nDry run only. Re-run with --confirm to apply.");
}

async function main() {
  const confirm = process.argv.includes("--confirm");
  const prisma = new PrismaClient();
  try {
    const plan = await planRemoval(prisma);
    const result = confirm ? await applyRemoval(prisma, plan) : { failed: [] };
    printPlan(plan, confirm);
    for (const f of result.failed) console.log(`NOT DELETED ${f.what}: ${f.reason}`);
    if (result.failed.length) process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
