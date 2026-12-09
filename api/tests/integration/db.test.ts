import { readdirSync } from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";
import assert from "node:assert/strict";

const enabled = process.env.RUN_DB_TESTS === "1";
const reason = "set RUN_DB_TESTS=1 and start the local database to run database tests";

type PrismaClientLike = {
  $queryRaw: (query: TemplateStringsArray, ...values: unknown[]) => Promise<unknown>;
  $disconnect: () => Promise<void>;
};

const SENSITIVE_TABLES = [
  "bookings",
  "plan_requests",
  "plan_items",
  "plan_item_costs",
  "proposals",
  "proposal_lines",
  "plan_messages",
  "plan_status_events",
  "platform_reviews",
  "conversations",
  "disputes",
  "messages",
  "payments",
  "reviews",
  "users",
  "vendors",
] as const;

const EXPECTED_TRIGGERS = [
  "trg_booking_transition",
  "trg_guard_vendor_privileged",
  "trg_review_eligibility",
  "trg_verification_transition",
] as const;

let prisma: PrismaClientLike | undefined;

async function client(): Promise<PrismaClientLike> {
  if (!prisma) {
    const mod = await import("../../src/config/prisma");
    prisma = mod.prisma as unknown as PrismaClientLike;
  }
  return prisma;
}

after(async () => {
  if (prisma) await prisma.$disconnect();
});

test("database: connects", { skip: !enabled ? reason : false }, async () => {
  const db = await client();
  const rows = (await db.$queryRaw`SELECT 1 AS ok`) as Array<{ ok: number }>;
  assert.equal(rows[0]?.ok, 1);
});

test("database: migrations are applied", { skip: !enabled ? reason : false }, async () => {
  const db = await client();
  const rows = (await db.$queryRaw`
    SELECT migration_name FROM _prisma_migrations
    WHERE finished_at IS NOT NULL
  `) as Array<{ migration_name: string }>;
  const applied = rows.map((row) => row.migration_name).sort();
  const onDisk = readdirSync(join(__dirname, "../../prisma/migrations"), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  assert.ok(applied.includes("20261209001437_init") && applied.includes("20261209001500_security"));
  assert.deepEqual(applied, onDisk, "every migration on disk is applied");
});

test("database: bookings no-overlap exclusion constraint exists", { skip: !enabled ? reason : false }, async () => {
  const db = await client();
  const rows = (await db.$queryRaw`
    SELECT indexname FROM pg_indexes
    WHERE schemaname = 'public' AND tablename = 'bookings' AND indexname = 'bookings_no_overlap'
  `) as Array<{ indexname: string }>;
  assert.equal(rows.length, 1);
});

test("database: RLS is enabled on sensitive tables", { skip: !enabled ? reason : false }, async () => {
  const db = await client();
  const rows = (await db.$queryRaw`
    SELECT c.relname, c.relrowsecurity
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = ANY(${[...SENSITIVE_TABLES]})
  `) as Array<{ relname: string; relrowsecurity: boolean }>;
  assert.deepEqual(
    rows.map((row) => row.relname).sort(),
    [...SENSITIVE_TABLES].sort(),
    "expected every sensitive table to exist",
  );
  const unprotected = rows.filter((row) => !row.relrowsecurity).map((row) => row.relname);
  assert.deepEqual(unprotected, []);
});

test("database: RLS policies are defined", { skip: !enabled ? reason : false }, async () => {
  const db = await client();
  const rows = (await db.$queryRaw`
    SELECT DISTINCT tablename FROM pg_policies WHERE schemaname = 'public'
  `) as Array<{ tablename: string }>;
  const withPolicies = new Set(rows.map((row) => row.tablename));
  for (const table of SENSITIVE_TABLES) {
    assert.ok(withPolicies.has(table), `expected an RLS policy on ${table}`);
  }
});

test("database: integrity triggers exist", { skip: !enabled ? reason : false }, async () => {
  const db = await client();
  const rows = (await db.$queryRaw`
    SELECT t.tgname
    FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND NOT t.tgisinternal
      AND t.tgname IN ('trg_booking_transition','trg_verification_transition','trg_guard_vendor_privileged','trg_review_eligibility')
  `) as Array<{ tgname: string }>;
  assert.deepEqual(
    rows.map((row) => row.tgname).sort(),
    [...EXPECTED_TRIGGERS].sort(),
  );
});
