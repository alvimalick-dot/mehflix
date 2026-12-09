import { prisma } from "../../config/prisma";
import { BadRequestError, ForbiddenError, NotFoundError } from "../../lib/errors";
import { notify } from "../../lib/notify";
import { audit } from "../../lib/audit";

function serializeDispute(d: {
  id: string;
  bookingId: string;
  reason: string;
  status: string;
  assignedTo: string | null;
  resolution: string | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: d.id,
    bookingId: d.bookingId,
    reason: d.reason,
    status: d.status,
    assignedTo: d.assignedTo,
    resolution: d.resolution,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
  };
}

async function loadBookingParticipants(bookingId: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { vendor: { select: { ownerUserId: true } } },
  });
  if (!booking || booking.deletedAt) throw new NotFoundError("Booking not found.");
  return booking;
}

export async function createDispute(userId: string, input: { bookingId: string; reason: string }) {
  const booking = await loadBookingParticipants(input.bookingId);
  const isCustomer = booking.customerUserId === userId;
  const isVendor = booking.vendor.ownerUserId === userId;
  if (!isCustomer && !isVendor) throw new ForbiddenError();

  const existingOpen = await prisma.dispute.findFirst({
    where: { bookingId: input.bookingId, status: { in: ["open", "under_review"] } },
  });
  if (existingOpen) throw new BadRequestError("This booking already has an open dispute.");

  const dispute = await prisma.dispute.create({
    data: { bookingId: input.bookingId, reason: input.reason, status: "open" },
  });

  const otherUserId = isCustomer ? booking.vendor.ownerUserId : booking.customerUserId;
  await notify({ userId: otherUserId, type: "dispute.opened", payload: { disputeId: dispute.id, bookingId: input.bookingId } });
  await audit(userId, "dispute.create", "dispute", dispute.id);

  return serializeDispute(dispute);
}

export async function listMyDisputes(userId: string, query: { page: number; pageSize: number }) {
  const where = {
    booking: {
      OR: [
        { customerUserId: userId },
        { vendor: { ownerUserId: userId } },
      ],
    },
  };
  const [total, disputes] = await Promise.all([
    prisma.dispute.count({ where }),
    prisma.dispute.findMany({
      where,
      include: { booking: { select: { id: true, status: true, vendorId: true } } },
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  return { total, page: query.page, pageSize: query.pageSize, data: disputes };
}

export async function listDisputesForAdmin(query: { status?: string; page: number; pageSize: number }) {
  const where = query.status ? { status: query.status as never } : {};
  const [total, disputes] = await Promise.all([
    prisma.dispute.count({ where }),
    prisma.dispute.findMany({
      where,
      include: {
        booking: {
          select: {
            id: true,
            status: true,
            customerUserId: true,
            vendor: { select: { id: true, businessName: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  return { total, page: query.page, pageSize: query.pageSize, data: disputes };
}

export async function updateDispute(actorUserId: string, disputeId: string, input: {
  status?: "open" | "under_review" | "resolved" | "rejected";
  resolution?: string;
  assignedTo?: string;
}) {
  const dispute = await prisma.dispute.findUnique({ where: { id: disputeId } });
  if (!dispute) throw new NotFoundError("Dispute not found.");

  if ((input.status === "resolved" || input.status === "rejected") && !input.resolution) {
    throw new BadRequestError("A resolution note is required to close a dispute.");
  }

  const updated = await prisma.dispute.update({
    where: { id: disputeId },
    data: {
      ...(input.status && { status: input.status }),
      ...(input.resolution !== undefined && { resolution: input.resolution }),
      ...(input.assignedTo !== undefined && { assignedTo: input.assignedTo }),
    },
  });

  await audit(actorUserId, `dispute.${input.status ?? "update"}`, "dispute", disputeId);

  const booking = await loadBookingParticipants(dispute.bookingId);
  await notify({ userId: booking.customerUserId, type: "dispute.updated", payload: { disputeId, status: updated.status } });
  await notify({ userId: booking.vendor.ownerUserId, type: "dispute.updated", payload: { disputeId, status: updated.status } });

  return serializeDispute(updated);
}
