-- CreateEnum
CREATE TYPE "price_unit" AS ENUM ('per_event', 'per_head', 'per_dish', 'per_day');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "pricing_mode" ADD VALUE 'starting_from';
ALTER TYPE "pricing_mode" ADD VALUE 'range';
ALTER TYPE "pricing_mode" ADD VALUE 'on_request';

-- AlterTable
ALTER TABLE "packages" ADD COLUMN     "priceMaxAmount" BIGINT,
ADD COLUMN     "priceUnit" "price_unit" NOT NULL DEFAULT 'per_event';
