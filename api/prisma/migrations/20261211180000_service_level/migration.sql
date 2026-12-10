-- Two service levels; a managed plan's proposal carries the fixed management fee.
CREATE TYPE "ServiceLevel" AS ENUM ('standard', 'managed');
ALTER TABLE "plan_requests" ADD COLUMN "serviceLevel" "ServiceLevel" NOT NULL DEFAULT 'standard';
ALTER TABLE "proposals" ADD COLUMN "managementFeeMinor" BIGINT NOT NULL DEFAULT 0;
ALTER TABLE "proposals" ADD CONSTRAINT "proposals_fee_in_total" CHECK ("managementFeeMinor" >= 0 AND "managementFeeMinor" <= "totalMinor");
