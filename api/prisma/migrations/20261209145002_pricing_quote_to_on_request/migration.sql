-- Legacy "quote" packages become "on_request" ("Priced by our team").
-- Separate migration: new enum values cannot be used in the transaction that adds them.
UPDATE "packages" SET "pricingMode" = 'on_request' WHERE "pricingMode" = 'quote';

-- A price range needs both ends, lowest first.
ALTER TABLE "packages"
  ADD CONSTRAINT packages_price_range_valid CHECK (
    "pricingMode" <> 'range'
    OR ("priceAmount" IS NOT NULL AND "priceMaxAmount" IS NOT NULL AND "priceAmount" <= "priceMaxAmount")
  );
