-- Commission snapshots: on the proposal line when sent, copied to the booking at payment.
-- Private columns: not granted to anon or authenticated.
ALTER TABLE "proposal_lines" ADD COLUMN "commissionBps" INTEGER, ADD COLUMN "commissionMinor" BIGINT;
ALTER TABLE "bookings" ADD COLUMN "commissionBps" INTEGER, ADD COLUMN "commissionMinor" BIGINT;
ALTER TABLE "proposal_lines" ADD CONSTRAINT "proposal_lines_commission_le_price"
  CHECK ("commissionMinor" IS NULL OR ("commissionMinor" >= 0 AND "commissionMinor" <= "priceMinor"));
