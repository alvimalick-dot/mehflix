-- CreateEnum
CREATE TYPE "plan_status" AS ENUM ('submitted', 'in_review', 'proposal_sent', 'negotiating', 'accepted', 'booked', 'completed', 'cancelled');

-- CreateEnum
CREATE TYPE "plan_item_vendor_status" AS ENUM ('pending', 'confirmed', 'declined', 'replaced');

-- CreateEnum
CREATE TYPE "proposal_status" AS ENUM ('sent', 'countered', 'accepted', 'expired', 'superseded');

-- AlterTable
ALTER TABLE "bookings" ADD COLUMN     "planItemId" UUID;

-- AlterTable
ALTER TABLE "ledger_entries" ADD COLUMN     "planRequestId" UUID,
ALTER COLUMN "bookingId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "payments" ADD COLUMN     "planRequestId" UUID,
ALTER COLUMN "bookingId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "refunds" ADD COLUMN     "planRequestId" UUID,
ALTER COLUMN "bookingId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "plan_requests" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "customerUserId" UUID NOT NULL,
    "status" "plan_status" NOT NULL DEFAULT 'submitted',
    "assignedCoordinatorId" UUID,
    "eventManagerUserId" UUID,
    "customerNotes" TEXT,
    "idempotencyKey" TEXT,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "bookedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "cancelReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "plan_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plan_items" (
    "id" UUID NOT NULL,
    "planRequestId" UUID NOT NULL,
    "vendorId" UUID NOT NULL,
    "packageId" UUID,
    "categoryId" UUID NOT NULL,
    "eventSessionId" UUID,
    "customerNotes" TEXT,
    "vendorStatus" "plan_item_vendor_status" NOT NULL DEFAULT 'pending',
    "replacesItemId" UUID,
    "addedByTeam" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "plan_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plan_item_costs" (
    "planItemId" UUID NOT NULL,
    "vendorCostMinor" BIGINT NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'PKR',
    "notes" TEXT,
    "updatedByUserId" UUID,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "plan_item_costs_pkey" PRIMARY KEY ("planItemId")
);

-- CreateTable
CREATE TABLE "proposals" (
    "id" UUID NOT NULL,
    "planRequestId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "status" "proposal_status" NOT NULL DEFAULT 'sent',
    "totalMinor" BIGINT NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'PKR',
    "validUntil" TIMESTAMP(3),
    "message" TEXT,
    "createdByUserId" UUID,
    "counterAmountMinor" BIGINT,
    "counterMessage" TEXT,
    "counteredAt" TIMESTAMP(3),
    "acceptedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "proposals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "proposal_lines" (
    "id" UUID NOT NULL,
    "proposalId" UUID NOT NULL,
    "planItemId" UUID NOT NULL,
    "priceMinor" BIGINT NOT NULL,
    "label" TEXT,

    CONSTRAINT "proposal_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plan_messages" (
    "id" UUID NOT NULL,
    "planRequestId" UUID NOT NULL,
    "authorUserId" UUID NOT NULL,
    "fromTeam" BOOLEAN NOT NULL DEFAULT false,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plan_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plan_status_events" (
    "id" UUID NOT NULL,
    "planRequestId" UUID NOT NULL,
    "fromStatus" "plan_status",
    "toStatus" "plan_status" NOT NULL,
    "actorUserId" UUID,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plan_status_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform_reviews" (
    "id" UUID NOT NULL,
    "planRequestId" UUID NOT NULL,
    "customerUserId" UUID NOT NULL,
    "rating" INTEGER NOT NULL,
    "text" TEXT,
    "moderationStatus" "moderation_status" NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "platform_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "plan_requests_eventId_key" ON "plan_requests"("eventId");

-- CreateIndex
CREATE INDEX "plan_requests_status_submittedAt_idx" ON "plan_requests"("status", "submittedAt");

-- CreateIndex
CREATE INDEX "plan_requests_assignedCoordinatorId_idx" ON "plan_requests"("assignedCoordinatorId");

-- CreateIndex
CREATE UNIQUE INDEX "plan_requests_customerUserId_idempotencyKey_key" ON "plan_requests"("customerUserId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "plan_items_planRequestId_idx" ON "plan_items"("planRequestId");

-- CreateIndex
CREATE INDEX "plan_items_vendorId_idx" ON "plan_items"("vendorId");

-- CreateIndex
CREATE UNIQUE INDEX "proposals_planRequestId_version_key" ON "proposals"("planRequestId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "proposal_lines_proposalId_planItemId_key" ON "proposal_lines"("proposalId", "planItemId");

-- CreateIndex
CREATE INDEX "plan_messages_planRequestId_createdAt_idx" ON "plan_messages"("planRequestId", "createdAt");

-- CreateIndex
CREATE INDEX "plan_status_events_planRequestId_createdAt_idx" ON "plan_status_events"("planRequestId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "platform_reviews_planRequestId_key" ON "platform_reviews"("planRequestId");

-- CreateIndex
CREATE INDEX "bookings_planItemId_idx" ON "bookings"("planItemId");

-- CreateIndex
CREATE INDEX "ledger_entries_planRequestId_idx" ON "ledger_entries"("planRequestId");

-- CreateIndex
CREATE INDEX "payments_planRequestId_idx" ON "payments"("planRequestId");

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_planItemId_fkey" FOREIGN KEY ("planItemId") REFERENCES "plan_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_planRequestId_fkey" FOREIGN KEY ("planRequestId") REFERENCES "plan_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_planRequestId_fkey" FOREIGN KEY ("planRequestId") REFERENCES "plan_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_planRequestId_fkey" FOREIGN KEY ("planRequestId") REFERENCES "plan_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_requests" ADD CONSTRAINT "plan_requests_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_requests" ADD CONSTRAINT "plan_requests_customerUserId_fkey" FOREIGN KEY ("customerUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_requests" ADD CONSTRAINT "plan_requests_assignedCoordinatorId_fkey" FOREIGN KEY ("assignedCoordinatorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_requests" ADD CONSTRAINT "plan_requests_eventManagerUserId_fkey" FOREIGN KEY ("eventManagerUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_items" ADD CONSTRAINT "plan_items_planRequestId_fkey" FOREIGN KEY ("planRequestId") REFERENCES "plan_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_items" ADD CONSTRAINT "plan_items_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "vendors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_items" ADD CONSTRAINT "plan_items_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "packages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_items" ADD CONSTRAINT "plan_items_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "vendor_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_items" ADD CONSTRAINT "plan_items_eventSessionId_fkey" FOREIGN KEY ("eventSessionId") REFERENCES "event_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_items" ADD CONSTRAINT "plan_items_replacesItemId_fkey" FOREIGN KEY ("replacesItemId") REFERENCES "plan_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_item_costs" ADD CONSTRAINT "plan_item_costs_planItemId_fkey" FOREIGN KEY ("planItemId") REFERENCES "plan_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposals" ADD CONSTRAINT "proposals_planRequestId_fkey" FOREIGN KEY ("planRequestId") REFERENCES "plan_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposal_lines" ADD CONSTRAINT "proposal_lines_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "proposals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposal_lines" ADD CONSTRAINT "proposal_lines_planItemId_fkey" FOREIGN KEY ("planItemId") REFERENCES "plan_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_messages" ADD CONSTRAINT "plan_messages_planRequestId_fkey" FOREIGN KEY ("planRequestId") REFERENCES "plan_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_messages" ADD CONSTRAINT "plan_messages_authorUserId_fkey" FOREIGN KEY ("authorUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_status_events" ADD CONSTRAINT "plan_status_events_planRequestId_fkey" FOREIGN KEY ("planRequestId") REFERENCES "plan_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platform_reviews" ADD CONSTRAINT "platform_reviews_planRequestId_fkey" FOREIGN KEY ("planRequestId") REFERENCES "plan_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platform_reviews" ADD CONSTRAINT "platform_reviews_customerUserId_fkey" FOREIGN KEY ("customerUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ===========================================================================
-- Managed marketplace: integrity + row level security (hand-written)
-- The API connects as the table owner (RLS bypassed) and enforces access in
-- the service layer; these policies are defence in depth for direct
-- Supabase (authenticated / anon) access.
-- ===========================================================================

-- A payment, ledger entry or refund belongs to exactly one booking OR one plan.
ALTER TABLE "payments" ADD CONSTRAINT payments_one_owner
  CHECK (num_nonnulls("bookingId", "planRequestId") = 1);
ALTER TABLE "ledger_entries" ADD CONSTRAINT ledger_entries_one_owner
  CHECK (num_nonnulls("bookingId", "planRequestId") = 1);
ALTER TABLE "refunds" ADD CONSTRAINT refunds_one_owner
  CHECK (num_nonnulls("bookingId", "planRequestId") = 1);

ALTER TABLE "proposals" ADD CONSTRAINT proposals_total_positive CHECK ("totalMinor" > 0);
ALTER TABLE "proposal_lines" ADD CONSTRAINT proposal_lines_price_nonneg CHECK ("priceMinor" >= 0);
ALTER TABLE "plan_item_costs" ADD CONSTRAINT plan_item_costs_nonneg CHECK ("vendorCostMinor" >= 0);
ALTER TABLE "platform_reviews" ADD CONSTRAINT platform_reviews_rating_range CHECK (rating BETWEEN 1 AND 5);

-- Helpers ------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_coordinator() RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
  AS $fn$
    SELECT EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur."userId" = public.current_user_id()
        AND ur.role IN ('coordinator', 'super_admin')
    )
  $fn$;

CREATE OR REPLACE FUNCTION public.plan_is_accessible(p_id uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
  AS $fn$
    SELECT public.is_coordinator() OR EXISTS (
      SELECT 1 FROM public.plan_requests p
      WHERE p.id = p_id AND p."customerUserId" = public.current_user_id()
    )
  $fn$;

-- Grants: new tables are not covered by the earlier GRANT ... ON ALL TABLES.
-- Clients only read; all writes go through the API.
REVOKE ALL ON "plan_requests", "plan_items", "plan_item_costs", "proposals", "proposal_lines",
              "plan_messages", "plan_status_events", "platform_reviews" FROM anon, authenticated;
GRANT SELECT ON "plan_requests", "plan_items", "plan_item_costs", "proposals", "proposal_lines",
                "plan_messages", "plan_status_events", "platform_reviews" TO authenticated;
GRANT ALL ON "plan_requests", "plan_items", "plan_item_costs", "proposals", "proposal_lines",
             "plan_messages", "plan_status_events", "platform_reviews" TO service_role;

-- Policies -------------------------------------------------------------------
ALTER TABLE "plan_requests" ENABLE ROW LEVEL SECURITY;
CREATE POLICY plan_requests_read ON "plan_requests" FOR SELECT TO authenticated
  USING ("customerUserId" = public.current_user_id() OR public.is_coordinator());

ALTER TABLE "plan_items" ENABLE ROW LEVEL SECURITY;
CREATE POLICY plan_items_read ON "plan_items" FOR SELECT TO authenticated
  USING (public.plan_is_accessible("planRequestId"));

-- Vendor cost: Mehflix team only.
ALTER TABLE "plan_item_costs" ENABLE ROW LEVEL SECURITY;
CREATE POLICY plan_item_costs_team_read ON "plan_item_costs" FOR SELECT TO authenticated
  USING (public.is_coordinator());

ALTER TABLE "proposals" ENABLE ROW LEVEL SECURITY;
CREATE POLICY proposals_read ON "proposals" FOR SELECT TO authenticated
  USING (public.plan_is_accessible("planRequestId"));

ALTER TABLE "proposal_lines" ENABLE ROW LEVEL SECURITY;
CREATE POLICY proposal_lines_read ON "proposal_lines" FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.proposals pr WHERE pr.id = "proposalId" AND public.plan_is_accessible(pr."planRequestId")));

ALTER TABLE "plan_messages" ENABLE ROW LEVEL SECURITY;
CREATE POLICY plan_messages_read ON "plan_messages" FOR SELECT TO authenticated
  USING (public.plan_is_accessible("planRequestId"));

ALTER TABLE "plan_status_events" ENABLE ROW LEVEL SECURITY;
CREATE POLICY plan_status_events_read ON "plan_status_events" FOR SELECT TO authenticated
  USING (public.plan_is_accessible("planRequestId"));

ALTER TABLE "platform_reviews" ENABLE ROW LEVEL SECURITY;
CREATE POLICY platform_reviews_read ON "platform_reviews" FOR SELECT TO authenticated
  USING ("moderationStatus" = 'published' OR "customerUserId" = public.current_user_id() OR public.is_coordinator());

-- Plan-level money: customers see their own plan payments/refunds; the ledger
-- (which records Mehflix margin and vendor shares) is team-only.
CREATE POLICY payments_plan_read ON public.payments FOR SELECT TO authenticated
  USING ("planRequestId" IS NOT NULL AND public.plan_is_accessible("planRequestId"));
CREATE POLICY refunds_plan_read ON public.refunds FOR SELECT TO authenticated
  USING ("planRequestId" IS NOT NULL AND public.plan_is_accessible("planRequestId"));
CREATE POLICY ledger_plan_team_read ON public.ledger_entries FOR SELECT TO authenticated
  USING ("planRequestId" IS NOT NULL AND public.is_coordinator());
