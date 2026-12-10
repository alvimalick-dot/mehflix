-- Per-vendor commission, set by a super admin. A vendor without a commission is not live.
ALTER TABLE "vendors" ADD COLUMN "commissionBps" INTEGER,
                      ADD COLUMN "commissionSetAt" TIMESTAMP(3),
                      ADD COLUMN "commissionSetByUserId" UUID;

ALTER TABLE "vendors" ADD CONSTRAINT "vendors_commission_range"
  CHECK ("commissionBps" IS NULL OR ("commissionBps" >= 0 AND "commissionBps" <= 10000));

-- The public catalogue (anon key, RLS policies) follows the same "live" rule as the API.
CREATE OR REPLACE FUNCTION public.vendor_is_public(v_id uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
  AS $fn$
    SELECT EXISTS (
      SELECT 1 FROM public.vendors v
      WHERE v.id = v_id
        AND v."verificationStatus" = 'approved'
        AND v."suspendedAt" IS NULL
        AND v."deletedAt" IS NULL
        AND v."commissionBps" IS NOT NULL
    )
  $fn$;

-- The new columns are private: 20261211120000_lock_public_columns grants only listed
-- columns, so anon and signed-in users can't read them.
