import type { TrustTier } from "@prisma/client";
import { prisma } from "../../config/prisma";

const TIER_WEIGHT: Record<TrustTier, number> = {
  listed: 0,
  verified: 250,
  trusted: 500,
};

export interface RankingInput {
  trustTier: TrustTier;
  ratingAvg: number;
  ratingCount: number;
  completedBookings: number;
  featured: boolean;
}

/**
 * Deterministic ranking signals (Milestone 3):
 * trust tier, review quality, review volume, completed on-platform events,
 * and paid featured placement. Recomputed only from persisted eligible data.
 */
export function computeRankingScore(input: RankingInput): number {
  const tier = TIER_WEIGHT[input.trustTier] ?? 0;
  const rating = Math.min(5, Math.max(0, input.ratingAvg)) * 40;
  const volume = Math.min(50, Math.max(0, input.ratingCount)) * 2;
  const completed = Math.min(100, Math.max(0, input.completedBookings)) * 3;
  const featured = input.featured ? 1000 : 0;
  return Math.round((tier + rating + volume + completed + featured) * 10000) / 10000;
}

export async function recomputeVendorRanking(vendorId: string): Promise<number> {
  const vendor = await prisma.vendor.findUnique({
    where: { id: vendorId },
    select: { trustTier: true, ratingAvg: true, ratingCount: true },
  });
  if (!vendor) return 0;

  const [completedBookings, featuredSubscription] = await Promise.all([
    prisma.booking.count({ where: { vendorId, status: "completed", deletedAt: null } }),
    prisma.vendorSubscription.findFirst({
      where: { vendorId, status: "active", featuredUntil: { gt: new Date() } },
      select: { id: true },
    }),
  ]);

  const score = computeRankingScore({
    trustTier: vendor.trustTier,
    ratingAvg: Number(vendor.ratingAvg),
    ratingCount: vendor.ratingCount,
    completedBookings,
    featured: Boolean(featuredSubscription),
  });

  await prisma.vendor.update({ where: { id: vendorId }, data: { rankingScore: score } });
  return score;
}

export async function recomputeAllVendorRankings(): Promise<number> {
  const vendors = await prisma.vendor.findMany({ where: { deletedAt: null }, select: { id: true } });
  for (const vendor of vendors) {
    await recomputeVendorRanking(vendor.id);
  }
  return vendors.length;
}
