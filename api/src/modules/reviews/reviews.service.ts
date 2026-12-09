import { prisma } from "../../config/prisma";
import { ConflictError, ForbiddenError, NotFoundError, UnprocessableError } from "../../lib/errors";
import { notify } from "../../lib/notify";
import { audit } from "../../lib/audit";
import { recomputeVendorRanking } from "../vendors/ranking.service";

function serializeReview(r: {
  id: string;
  bookingId: string;
  customerUserId: string;
  vendorId: string;
  rating: number;
  text: string | null;
  moderationStatus: string;
  createdAt: Date;
  customer?: { profile: { displayName: string | null } | null };
}) {
  return {
    id: r.id,
    bookingId: r.bookingId,
    customerUserId: r.customerUserId,
    vendorId: r.vendorId,
    rating: r.rating,
    text: r.text,
    moderationStatus: r.moderationStatus,
    createdAt: r.createdAt,
    authorName: r.customer?.profile?.displayName ?? null,
  };
}

async function recomputeVendorRating(vendorId: string) {
  const agg = await prisma.review.aggregate({
    where: { vendorId, moderationStatus: "published" },
    _avg: { rating: true },
    _count: { _all: true },
  });
  await prisma.vendor.update({
    where: { id: vendorId },
    data: {
      ratingAvg: Math.round((agg._avg.rating ?? 0) * 100) / 100,
      ratingCount: agg._count._all,
    },
  });
}

export async function createReview(userId: string, input: { bookingId: string; rating: number; text?: string }) {
  const booking = await prisma.booking.findUnique({
    where: { id: input.bookingId },
    include: { vendor: true },
  });
  if (!booking || booking.deletedAt) throw new NotFoundError("Booking not found.");
  if (booking.customerUserId !== userId) throw new ForbiddenError("Only the booking customer can review it.");
  if (booking.status !== "completed") {
    throw new UnprocessableError("Reviews are only allowed on completed bookings.");
  }

  const existing = await prisma.review.findUnique({ where: { bookingId: booking.id } });
  if (existing) throw new ConflictError("This booking already has a review.");

  const review = await prisma.review.create({
    data: {
      bookingId: booking.id,
      customerUserId: userId,
      vendorId: booking.vendorId,
      rating: input.rating,
      text: input.text ?? null,
    },
  });

  await notify({ userId: booking.vendor.ownerUserId, type: "review.submitted", payload: { reviewId: review.id } });
  return serializeReview(review);
}

export async function listVendorReviews(vendorId: string, query: { page: number; pageSize: number }) {
  const where = { vendorId, moderationStatus: "published" as const };
  const [total, reviews] = await Promise.all([
    prisma.review.count({ where }),
    prisma.review.findMany({
      where,
      include: { customer: { select: { profile: { select: { displayName: true } } } } },
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  return { total, page: query.page, pageSize: query.pageSize, data: reviews.map(serializeReview) };
}

export async function listReviewsForModeration(query: { status?: string; page: number; pageSize: number }) {
  const where = query.status ? { moderationStatus: query.status as never } : {};
  const [total, reviews] = await Promise.all([
    prisma.review.count({ where }),
    prisma.review.findMany({
      where,
      include: {
        vendor: { select: { id: true, businessName: true } },
        customer: { select: { id: true, email: true, profile: { select: { displayName: true } } } },
      },
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  return {
    total,
    page: query.page,
    pageSize: query.pageSize,
    data: reviews.map((r) => ({ ...serializeReview(r), vendor: r.vendor, customer: { id: r.customer.id, email: r.customer.email } })),
  };
}

export async function moderateReview(
  actorUserId: string,
  reviewId: string,
  action: "publish" | "reject",
) {
  const review = await prisma.review.findUnique({ where: { id: reviewId } });
  if (!review) throw new NotFoundError("Review not found.");

  const moderationStatus = action === "publish" ? "published" : "rejected";
  const updated = await prisma.review.update({
    where: { id: reviewId },
    data: { moderationStatus },
  });

  await recomputeVendorRating(review.vendorId);
  await recomputeVendorRanking(review.vendorId);
  await audit(actorUserId, `review.${action}`, "review", reviewId);

  return serializeReview(updated);
}
