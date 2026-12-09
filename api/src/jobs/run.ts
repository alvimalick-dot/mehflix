import { prisma } from "../config/prisma";
import { runExpirySweep } from "./expiry";
import { recomputeAllVendorRankings } from "../modules/vendors/ranking.service";

async function main(): Promise<void> {
  const result = await runExpirySweep();
  const rankedVendors = await recomputeAllVendorRankings();
  console.log(
    `[jobs] expiredBookings=${result.expiredBookings} expiredQuotes=${result.expiredQuotes} remindersSent=${result.remindersSent} rankedVendors=${rankedVendors}`,
  );
}

main()
  .catch((err: unknown) => {
    console.error("[jobs] sweep failed", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
