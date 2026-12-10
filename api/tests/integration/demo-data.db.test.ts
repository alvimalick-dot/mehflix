/**
 * Fix 4: demo data never reaches production, the cleanup script only deletes
 * unlinked demo records (dry run first), and make-admin needs a confirmed account.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { demoSeedAllowed } from "../../prisma/demo-data";
import { applyRemoval, planRemoval, type DemoTargets } from "../../scripts/remove-demo-data";
import { grantSuperAdmin, MakeAdminError } from "../../scripts/make-admin";

const enabled = process.env.RUN_DB_TESTS === "1";
const reason = "set RUN_DB_TESTS=1 and start the local database to run demo-data tests";

describe("demo seed guard", () => {
  test("demo data is allowed locally and refused in production unless SEED_DEMO=true", () => {
    assert.equal(demoSeedAllowed({ NODE_ENV: "development" }), true);
    assert.equal(demoSeedAllowed({}), true);
    assert.equal(demoSeedAllowed({ NODE_ENV: "production" }), false);
    assert.equal(demoSeedAllowed({ NODE_ENV: "production", SEED_DEMO: "1" }), false);
    assert.equal(demoSeedAllowed({ NODE_ENV: "production", SEED_DEMO: "true" }), true);
  });
});

describe("demo data on the database", { skip: enabled ? false : reason }, () => {
  let prisma: PrismaClient;
  const tag = randomUUID().slice(0, 8);
  const ids: Record<string, string> = {};
  const authIds = { claimed: randomUUID(), confirmed: randomUUID(), unconfirmed: randomUUID() };
  const email = (k: string) => `demo-${k}-${tag}@test.local`;
  let targets: DemoTargets;

  before(async () => {
    prisma = new PrismaClient();
    const city = await prisma.city.create({ data: { slug: `demo-city-${tag}`, name: `Demo City ${tag}` } });
    const cat = await prisma.vendorCategory.create({ data: { slug: `demo_cat_${tag}`, name: `Demo Cat ${tag}` } });
    ids.city = city.id;
    ids.cat = cat.id;

    const mk = (k: string, role: "customer" | "vendor" | "super_admin" | "reviewer", authUserId?: string) =>
      prisma.user.create({ data: { email: email(k), authUserId, roles: { create: [{ role }] }, profile: { create: { displayName: k } } } });
    const owner = await mk("owner", "vendor");
    const loner = await mk("loner", "customer");
    const busy = await mk("busy", "customer");
    const claimed = await mk("claimed", "super_admin", authIds.claimed);
    await prisma.userRole.create({ data: { userId: claimed.id, role: "customer" } });
    Object.assign(ids, { owner: owner.id, loner: loner.id, busy: busy.id, claimed: claimed.id });

    const vendor = await prisma.vendor.create({
      data: { ownerUserId: owner.id, categoryId: cat.id, cityId: city.id, businessName: "Demo Hall", slug: `demo-hall-${tag}` },
    });
    await prisma.package.create({ data: { vendorId: vendor.id, name: "Demo package", pricingMode: "on_request" } });
    ids.vendor = vendor.id;
    // "busy" has history: an event, so it must be kept.
    const ev = await prisma.event.create({ data: { customerUserId: busy.id, title: "Real event", cityId: city.id } });
    ids.event = ev.id;

    targets = {
      emails: [email("owner"), email("loner"), email("busy"), email("claimed").toUpperCase()],
      vendorSlugs: [`demo-hall-${tag}`],
      companySlugs: [],
    };
  });

  after(async () => {
    if (!prisma) return;
    await prisma.event.deleteMany({ where: { id: ids.event } });
    await prisma.package.deleteMany({ where: { vendorId: ids.vendor } });
    await prisma.vendor.deleteMany({ where: { id: ids.vendor } });
    await prisma.auditLog.deleteMany({ where: { targetId: { in: Object.values(ids) } } });
    await prisma.user.deleteMany({ where: { email: { contains: tag } } });
    await prisma.$executeRaw`DELETE FROM auth.users WHERE id IN (${authIds.confirmed}::uuid, ${authIds.unconfirmed}::uuid)`;
    await prisma.vendorCategory.deleteMany({ where: { id: ids.cat } });
    await prisma.city.deleteMany({ where: { id: ids.city } });
    await prisma.$disconnect();
  });

  test("the dry run lists what it would do and changes nothing", async () => {
    const plan = await planRemoval(prisma, targets);
    assert.deepEqual(plan.deleteVendors.map((v) => v.slug), [`demo-hall-${tag}`]);
    assert.deepEqual(plan.deleteUsers.map((u) => u.email).sort(), [email("loner"), email("owner")].sort());
    assert.deepEqual(plan.keepUsers.map((u) => u.email), [email("busy")]);
    assert.match(plan.keepUsers[0]!.reason, /event/);
    assert.deepEqual(plan.claimedUsers.map((u) => [u.email, u.staffRoles]), [[email("claimed"), ["super_admin"]]]);
    // Nothing was deleted by planning.
    assert.equal(await prisma.user.count({ where: { email: { contains: tag } } }), 4);
    assert.equal(await prisma.vendor.count({ where: { id: ids.vendor } }), 1);
  });

  test("--confirm deletes unlinked demo data, keeps linked and claimed accounts, strips claimed staff roles", async () => {
    const result = await applyRemoval(prisma, await planRemoval(prisma, targets));
    assert.deepEqual(result.failed, []);
    assert.equal(await prisma.vendor.count({ where: { id: ids.vendor } }), 0);
    assert.equal(await prisma.package.count({ where: { vendorId: ids.vendor } }), 0);
    assert.equal(await prisma.user.count({ where: { id: { in: [ids.owner!, ids.loner!] } } }), 0);
    assert.equal(await prisma.user.count({ where: { id: ids.busy } }), 1, "account with history kept");
    assert.equal(await prisma.event.count({ where: { id: ids.event } }), 1, "history kept");
    const claimedRoles = (await prisma.userRole.findMany({ where: { userId: ids.claimed } })).map((r) => r.role);
    assert.deepEqual(claimedRoles, ["customer"], "claimed account keeps the account but loses super_admin");
  });

  test("make-admin refuses unknown, never-signed-in and unconfirmed accounts", async () => {
    await assert.rejects(grantSuperAdmin(prisma, `nobody-${tag}@test.local`), MakeAdminError);
    await assert.rejects(grantSuperAdmin(prisma, email("busy")), /never signed in/);
    await assert.rejects(grantSuperAdmin(prisma, "not-an-email"), MakeAdminError);

    await prisma.$executeRaw`INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (${authIds.unconfirmed}::uuid, ${email("unconfirmed")}, NULL)`;
    await prisma.user.create({ data: { email: email("unconfirmed"), authUserId: authIds.unconfirmed, roles: { create: [{ role: "customer" }] } } });
    await assert.rejects(grantSuperAdmin(prisma, email("unconfirmed")), /not confirmed/);
  });

  test("make-admin grants super_admin to a confirmed account, once, with an audit entry", async () => {
    await prisma.$executeRaw`INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (${authIds.confirmed}::uuid, ${email("confirmed")}, now())`;
    const u = await prisma.user.create({ data: { email: email("confirmed"), authUserId: authIds.confirmed, roles: { create: [{ role: "customer" }] } } });
    ids.confirmed = u.id;
    const first = await grantSuperAdmin(prisma, email("confirmed").toUpperCase());
    assert.equal(first.already, false);
    const again = await grantSuperAdmin(prisma, email("confirmed"));
    assert.equal(again.already, true);
    assert.equal(await prisma.userRole.count({ where: { userId: u.id, role: "super_admin" } }), 1);
    assert.equal(await prisma.auditLog.count({ where: { targetId: u.id, action: "role.grant" } }), 1);
  });

  test("the seed skips demo data in production", () => {
    const apiDir = path.resolve(__dirname, "../..");
    const run = spawnSync(process.execPath, ["--import", "tsx", "prisma/seed.ts"], {
      cwd: apiDir,
      env: { ...process.env, NODE_ENV: "production", SEED_DEMO: "" },
      encoding: "utf8",
      timeout: 120_000,
    });
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /Demo data SKIPPED/);
    assert.doesNotMatch(run.stdout, /accounts: admin@mehflix\.pk/);
  });
});
