-- Vendor payouts from the advance, and the vendor's "balance received" mark.
CREATE TYPE "VendorPayoutStatus" AS ENUM ('pending', 'paid', 'cancelled');

ALTER TABLE "bookings" ADD COLUMN "balanceReceivedAt" TIMESTAMP(3);

CREATE TABLE "vendor_payouts" (
  "id" UUID NOT NULL,
  "bookingId" UUID NOT NULL,
  "vendorId" UUID NOT NULL,
  "amountMinor" BIGINT NOT NULL,
  "currency" CHAR(3) NOT NULL DEFAULT 'PKR',
  "status" "VendorPayoutStatus" NOT NULL DEFAULT 'pending',
  "reference" TEXT,
  "paidAt" TIMESTAMP(3),
  "paidByUserId" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "vendor_payouts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "vendor_payouts_amount_nonneg" CHECK ("amountMinor" >= 0)
);
CREATE UNIQUE INDEX "vendor_payouts_bookingId_key" ON "vendor_payouts"("bookingId");
CREATE INDEX "vendor_payouts_status_createdAt_idx" ON "vendor_payouts"("status", "createdAt");
CREATE INDEX "vendor_payouts_vendorId_idx" ON "vendor_payouts"("vendorId");
ALTER TABLE "vendor_payouts" ADD CONSTRAINT "vendor_payouts_bookingId_fkey"
  FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- API-only table: row security on, no policies, no grants to anon or signed-in users.
ALTER TABLE "vendor_payouts" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "vendor_payouts" FROM anon, authenticated;
-- The new bookings column follows the bookings column grants (readable by participants).
GRANT SELECT ("balanceReceivedAt") ON "bookings" TO authenticated;
