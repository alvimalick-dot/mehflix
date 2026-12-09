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
  avgResponseHours?: number | null;
}

/**
 * Deterministic ranking signals (Milestone 3):
 * trust tier, review quality, review volume, completed on-platform events,
 * vendor responsiveness, and paid featured placement. Recomputed only from
 * persisted eligible data.
 */
export function computeRankingScore(input: RankingInput): number {
  const tier = TIER_WEIGHT[input.trustTier] ?? 0;
  const rating = Math.min(5, Math.max(0, input.ratingAvg)) * 40;
  const volume = Math.min(50, Math.max(0, input.ratingCount)) * 2;
  const completed = Math.min(100, Math.max(0, input.completedBookings)) * 3;
  // Faster first response is better: ~1h => full 100, 48h+ => 0.
  const response =
    input.avgResponseHours == null
      ? 0
      : Math.round(Math.max(0, Math.min(100, (48 - input.avgResponseHours) * (100 / 47))));
  const featured = input.featured ? 1000 : 0;
  return Math.round((tier + rating + volume + completed + response + featured) * 10000) / 10000;
}

async function getAverageResponseHours(vendorId: string): Promise<number | null> {
  const inquiries = await prisma.inquiry.findMany({
    where: { vendorId, quotes: { some: {} } },
    select: {
      createdAt: true,
      quotes: { orderBy: { createdAt: "asc" }, take: 1, select: { createdAt: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  const samples: number[] = [];
  for (const inquiry of inquiries) {
    const firstQuote = inquiry.quotes[0];
    if (!firstQuote) continue;
    const hours = (firstQuote.createdAt.getTime() - inquiry.createdAt.getTime()) / 3_600_000;
    if (Number.isFinite(hours) && hours >= 0) samples.push(hours);
  }
  if (samples.length === 0) return null;
  return samples.reduce((sum, value) => sum + value, 0) / samples.length;
}

export async function recomputeVendorRanking(vendorId: string): Promise<number> {
  const vendor = await prisma.vendor.findUnique({
    where: { id: vendorId },
    select: { trustTier: true, ratingAvg: true, ratingCount: true },
  });
  if (!vendor) return 0;

  const [completedBookings, featuredSubscription, avgResponseHours] = await Promise.all([
    prisma.booking.count({ where: { vendorId, status: "completed", deletedAt: null } }),
    prisma.vendorSubscription.findFirst({
      where: { vendorId, status: "active", featuredUntil: { gt: new Date() } },
      select: { id: true },
    }),
    getAverageResponseHours(vendorId),
  ]);

  const score = computeRankingScore({
    trustTier: vendor.trustTier,
    ratingAvg: Number(vendor.ratingAvg),
    ratingCount: vendor.ratingCount,
    completedBookings,
    featured: Boolean(featuredSubscription),
    avgResponseHours,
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
