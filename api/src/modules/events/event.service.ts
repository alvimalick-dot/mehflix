import { Prisma } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { ForbiddenError, NotFoundError, BadRequestError } from "../../lib/errors";
import { notify } from "../../lib/notify";

const eventInclude = {
  type: true,
  city: true,
  company: true,
  sessions: {
    include: { city: true },
    orderBy: { startsAt: "asc" as const },
  },
  checklistItems: true,
} satisfies Prisma.EventInclude;

type EventFull = Prisma.EventGetPayload<{ include: typeof eventInclude }>;

function serialize(e: EventFull) {
  return {
    id: e.id,
    title: e.title,
    description: e.description,
    status: e.status,
    guestCount: e.guestCount,
    budgetMin: e.budgetMin?.toString() ?? null,
    budgetMax: e.budgetMax?.toString() ?? null,
    currency: e.currency,
    startsOn: e.startsOn,
    endsOn: e.endsOn,
    type: e.type ? { id: e.type.id, code: e.type.code, name: e.type.name } : null,
    city: e.city ? { id: e.city.id, slug: e.city.slug, name: e.city.name } : null,
    company: e.company ? { id: e.company.id, name: e.company.name, slug: e.company.slug } : null,
    sessions: e.sessions.map((s) => ({
      id: s.id,
      kind: s.kind,
      name: s.name,
      startsAt: s.startsAt,
      endsAt: s.endsAt,
      timezone: s.timezone,
      venueText: s.venueText,
      guestCount: s.guestCount,
      city: s.city ? { id: s.city.id, slug: s.city.slug, name: s.city.name } : null,
    })),
    checklistItems: e.checklistItems.map((c) => ({
      id: c.id,
      kind: c.kind,
      label: c.label,
      isRequired: c.isRequired,
      completedAt: c.completedAt,
    })),
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
  };
}

async function assertAccess(userId: string, eventId: string) {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: { company: { include: { members: true } } },
  });
  if (!event || event.deletedAt) throw new NotFoundError("Event not found.");
  const isOwner = event.customerUserId === userId;
  const isMember = event.company?.members.some((m) => m.userId === userId && m.status === "active");
  if (!isOwner && !isMember) throw new ForbiddenError();
  return event;
}

export async function listEvents(userId: string) {
  const events = await prisma.event.findMany({
    where: {
      deletedAt: null,
      OR: [
        { customerUserId: userId },
        { company: { members: { some: { userId, status: "active" } } } },
      ],
    },
    include: eventInclude,
    orderBy: { createdAt: "desc" },
  });
  return events.map(serialize);
}

export async function getEvent(userId: string, eventId: string) {
  await assertAccess(userId, eventId);
  const event = await prisma.event.findUnique({ where: { id: eventId }, include: eventInclude });
  if (!event) throw new NotFoundError("Event not found.");
  return serialize(event);
}

export async function createEvent(userId: string, input: {
  title: string; description?: string; typeCode?: string; citySlug?: string;
  guestCount?: number; budgetMin?: number; budgetMax?: number; startsOn?: string; endsOn?: string;
  companyId?: string;
}) {
  const typeId = input.typeCode
    ? (await prisma.eventType.findUnique({ where: { code: input.typeCode } }))?.id ?? null
    : null;
  const cityId = input.citySlug
    ? (await prisma.city.findUnique({ where: { slug: input.citySlug } }))?.id ?? null
    : null;

  if (input.companyId) {
    const member = await prisma.companyMember.findUnique({
      where: { companyId_userId: { companyId: input.companyId, userId } },
    });
    if (!member || member.status !== "active") throw new ForbiddenError("Not a member of this company.");
  }

  const event = await prisma.event.create({
    data: {
      customerUserId: userId,
      companyId: input.companyId ?? null,
      typeId,
      cityId,
      title: input.title,
      description: input.description ?? null,
      guestCount: input.guestCount ?? null,
      budgetMin: input.budgetMin ? BigInt(input.budgetMin) : null,
      budgetMax: input.budgetMax ? BigInt(input.budgetMax) : null,
      startsOn: input.startsOn ? new Date(input.startsOn) : null,
      endsOn: input.endsOn ? new Date(input.endsOn) : null,
    },
    include: eventInclude,
  });

  // Copy checklist items from event type
  if (typeId) {
    const items = await prisma.eventTypeChecklistItem.findMany({ where: { eventTypeId: typeId } });
    if (items.length > 0) {
      await prisma.eventChecklistItem.createMany({
        data: items.map((item) => ({
          eventId: event.id,
          sourceItemId: item.id,
          kind: item.kind,
          label: item.label,
          isRequired: item.isRequired,
          sortOrder: item.sortOrder,
        })),
      });
    }
  }

  await notify({ userId, type: "event.created", payload: { eventId: event.id } });
  return serialize(event);
}

export async function updateEvent(userId: string, eventId: string, input: Partial<{
  title: string; description: string; status: string; guestCount: number;
  budgetMin: number; budgetMax: number; startsOn: string; endsOn: string;
}>) {
  await assertAccess(userId, eventId);
  const event = await prisma.event.update({
    where: { id: eventId },
    data: {
      ...(input.title && { title: input.title }),
      ...(input.description !== undefined && { description: input.description }),
      ...(input.guestCount !== undefined && { guestCount: input.guestCount }),
      ...(input.budgetMin !== undefined && { budgetMin: BigInt(input.budgetMin) }),
      ...(input.budgetMax !== undefined && { budgetMax: BigInt(input.budgetMax) }),
      ...(input.startsOn && { startsOn: new Date(input.startsOn) }),
      ...(input.endsOn && { endsOn: new Date(input.endsOn) }),
    },
    include: eventInclude,
  });
  return serialize(event);
}

export async function deleteEvent(userId: string, eventId: string) {
  const event = await assertAccess(userId, eventId);
  if (event.customerUserId !== userId) throw new ForbiddenError("Only the event owner can delete it.");
  await prisma.event.update({ where: { id: eventId }, data: { deletedAt: new Date() } });
  return { deleted: true };
}

// Sessions
export async function addSession(userId: string, eventId: string, input: {
  kind?: string; name?: string; startsAt: string; endsAt: string;
  timezone?: string; citySlug?: string; venueText?: string; guestCount?: number;
}) {
  await assertAccess(userId, eventId);
  const cityId = input.citySlug
    ? (await prisma.city.findUnique({ where: { slug: input.citySlug } }))?.id ?? null
    : null;

  return prisma.eventSession.create({
    data: {
      eventId,
      kind: input.kind ?? null,
      name: input.name ?? null,
      startsAt: new Date(input.startsAt),
      endsAt: new Date(input.endsAt),
      timezone: input.timezone ?? "Asia/Karachi",
      cityId,
      venueText: input.venueText ?? null,
      guestCount: input.guestCount ?? null,
    },
    include: { city: true },
  });
}

export async function updateSession(userId: string, eventId: string, sessionId: string, input: Partial<{
  kind: string; name: string; startsAt: string; endsAt: string;
  timezone: string; venueText: string; guestCount: number;
}>) {
  await assertAccess(userId, eventId);
  return prisma.eventSession.update({
    where: { id: sessionId },
    data: {
      ...(input.kind !== undefined && { kind: input.kind }),
      ...(input.name !== undefined && { name: input.name }),
      ...(input.startsAt && { startsAt: new Date(input.startsAt) }),
      ...(input.endsAt && { endsAt: new Date(input.endsAt) }),
      ...(input.timezone && { timezone: input.timezone }),
      ...(input.venueText !== undefined && { venueText: input.venueText }),
      ...(input.guestCount !== undefined && { guestCount: input.guestCount }),
    },
  });
}

export async function deleteSession(userId: string, eventId: string, sessionId: string) {
  await assertAccess(userId, eventId);
  await prisma.eventSession.delete({ where: { id: sessionId } });
  return { deleted: true };
}

// Shortlists
export async function addShortlist(userId: string, eventId: string, sessionId: string, vendorId: string, packageId?: string) {
  await assertAccess(userId, eventId);
  const vendor = await prisma.vendor.findUnique({ where: { id: vendorId } });
  if (!vendor || vendor.verificationStatus !== "approved" || vendor.suspendedAt) {
    throw new BadRequestError("Vendor is not available.");
  }
  return prisma.eventShortlist.upsert({
    where: { eventSessionId_vendorId: { eventSessionId: sessionId, vendorId } },
    update: { packageId: packageId ?? null },
    create: { eventSessionId: sessionId, vendorId, packageId: packageId ?? null },
  });
}

export async function removeShortlist(userId: string, eventId: string, shortlistId: string) {
  await assertAccess(userId, eventId);
  await prisma.eventShortlist.delete({ where: { id: shortlistId } });
  return { deleted: true };
}

export async function listShortlists(userId: string, eventId: string, sessionId: string) {
  await assertAccess(userId, eventId);
  return prisma.eventShortlist.findMany({
    where: { eventSessionId: sessionId },
    include: { vendor: { include: { category: true, city: true } }, package: true },
  });
}

// Checklist
export async function completeChecklistItem(userId: string, eventId: string, itemId: string) {
  await assertAccess(userId, eventId);
  return prisma.eventChecklistItem.update({
    where: { id: itemId },
    data: { completedAt: new Date(), completedByUserId: userId },
  });
}
