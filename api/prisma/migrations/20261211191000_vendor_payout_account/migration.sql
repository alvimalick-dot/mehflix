-- The bank account Mehflix transfers a vendor's payouts to. Vendors table uses
-- column-level grants, so these new columns are not readable by anon or
-- signed-in users through Supabase: only the API reads them.
ALTER TABLE "vendors" ADD COLUMN "payoutBankName" TEXT;
ALTER TABLE "vendors" ADD COLUMN "payoutAccountTitle" TEXT;
ALTER TABLE "vendors" ADD COLUMN "payoutIban" TEXT;
ALTER TABLE "vendors" ADD COLUMN "payoutAccountSetAt" TIMESTAMP(3);
