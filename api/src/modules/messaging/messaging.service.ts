import { prisma } from "../../config/prisma";
import { BadRequestError, ForbiddenError, NotFoundError } from "../../lib/errors";
import { notify } from "../../lib/notify";

const vendorSummary = { select: { id: true, businessName: true, slug: true, ownerUserId: true } } as const;
const customerSummary = {
  select: { id: true, email: true, profile: { select: { displayName: true } } },
} as const;

function serializeMessage(m: {
  id: string;
  conversationId: string;
  senderUserId: string;
  body: string;
  attachmentRef: string | null;
  readAt: Date | null;
  createdAt: Date;
}) {
  return {
    id: m.id,
    conversationId: m.conversationId,
    senderUserId: m.senderUserId,
    body: m.body,
    attachmentRef: m.attachmentRef,
    readAt: m.readAt,
    createdAt: m.createdAt,
  };
}

async function assertSessionAccess(userId: string, eventSessionId: string) {
  const session = await prisma.eventSession.findUnique({
    where: { id: eventSessionId },
    include: { event: { include: { company: { include: { members: true } } } } },
  });
  if (!session || session.event.deletedAt) throw new NotFoundError("Event session not found.");
  const isOwner = session.event.customerUserId === userId;
  const isMember = session.event.company?.members.some(
    (m) => m.userId === userId && m.status === "active",
  );
  if (!isOwner && !isMember) throw new ForbiddenError("You do not have access to this event session.");
  return session;
}

async function loadConversation(userId: string, conversationId: string) {
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: { vendor: vendorSummary, customer: customerSummary, eventSession: { select: { id: true, name: true } } },
  });
  if (!conversation) throw new NotFoundError("Conversation not found.");

  const isCustomer = conversation.customerUserId === userId;
  const isVendor = conversation.vendor.ownerUserId === userId;
  if (!isCustomer && !isVendor) throw new ForbiddenError();

  return { conversation, isCustomer, isVendor };
}

async function touchConversation(conversationId: string) {
  await prisma.conversation.update({
    where: { id: conversationId },
    data: { lastMessageAt: new Date() },
  });
}

export async function listConversations(userId: string) {
  const conversations = await prisma.conversation.findMany({
    where: {
      OR: [
        { customerUserId: userId },
        { vendor: { ownerUserId: userId } },
      ],
    },
    include: {
      vendor: vendorSummary,
      customer: customerSummary,
      eventSession: { select: { id: true, name: true } },
      messages: { orderBy: { createdAt: "desc" }, take: 1 },
    },
    orderBy: [{ lastMessageAt: "desc" }, { createdAt: "desc" }],
  });

  return conversations.map((c) => ({
    id: c.id,
    customerUserId: c.customerUserId,
    vendorId: c.vendorId,
    eventSessionId: c.eventSessionId,
    lastMessageAt: c.lastMessageAt,
    createdAt: c.createdAt,
    vendor: c.vendor,
    customer: c.customer,
    eventSession: c.eventSession,
    lastMessage: c.messages[0] ? serializeMessage(c.messages[0]) : null,
  }));
}

export async function createConversation(
  userId: string,
  input: { vendorId: string; eventSessionId?: string; message?: string },
) {
  const vendor = await prisma.vendor.findUnique({ where: { id: input.vendorId } });
  if (!vendor || vendor.deletedAt || vendor.suspendedAt) throw new NotFoundError("Vendor not found.");
  if (vendor.verificationStatus !== "approved") {
    throw new BadRequestError("This vendor is not available for messaging yet.");
  }
  if (vendor.ownerUserId === userId) throw new BadRequestError("You cannot message your own business.");

  if (input.eventSessionId) await assertSessionAccess(userId, input.eventSessionId);

  let conversation = await prisma.conversation.findFirst({
    where: {
      customerUserId: userId,
      vendorId: input.vendorId,
      eventSessionId: input.eventSessionId ?? null,
    },
    include: { vendor: vendorSummary, customer: customerSummary },
  });

  if (!conversation) {
    conversation = await prisma.conversation.create({
      data: {
        customerUserId: userId,
        vendorId: input.vendorId,
        eventSessionId: input.eventSessionId ?? null,
        lastMessageAt: input.message ? new Date() : null,
      },
      include: { vendor: vendorSummary, customer: customerSummary },
    });
  }

  if (input.message) {
    await prisma.message.create({
      data: { conversationId: conversation.id, senderUserId: userId, body: input.message },
    });
    await touchConversation(conversation.id);
    await notify({
      userId: vendor.ownerUserId,
      type: "message.received",
      payload: { conversationId: conversation.id },
    });
  }

  return {
    id: conversation.id,
    customerUserId: conversation.customerUserId,
    vendorId: conversation.vendorId,
    eventSessionId: conversation.eventSessionId,
    lastMessageAt: conversation.lastMessageAt,
    createdAt: conversation.createdAt,
    vendor: conversation.vendor,
    customer: conversation.customer,
  };
}

export async function getMessages(
  userId: string,
  conversationId: string,
  query: { before?: string; limit: number },
) {
  await loadConversation(userId, conversationId);

  const messages = await prisma.message.findMany({
    where: {
      conversationId,
      ...(query.before && { createdAt: { lt: new Date(query.before) } }),
    },
    orderBy: { createdAt: "desc" },
    take: query.limit,
    include: { sender: { select: { id: true, profile: { select: { displayName: true } } } } },
  });

  await prisma.message.updateMany({
    where: { conversationId, senderUserId: { not: userId }, readAt: null },
    data: { readAt: new Date() },
  });

  const hasMore = messages.length === query.limit;
  return {
    data: messages.reverse().map((m) => ({
      ...serializeMessage(m),
      sender: { id: m.sender.id, displayName: m.sender.profile?.displayName ?? null },
    })),
    nextCursor: hasMore ? messages[0]?.createdAt ?? null : null,
  };
}

export async function sendMessage(
  userId: string,
  conversationId: string,
  input: { body: string; attachmentRef?: string },
) {
  const { conversation } = await loadConversation(userId, conversationId);

  const message = await prisma.message.create({
    data: {
      conversationId,
      senderUserId: userId,
      body: input.body,
      attachmentRef: input.attachmentRef ?? null,
    },
  });
  await touchConversation(conversationId);

  const recipientUserId =
    conversation.customerUserId === userId
      ? conversation.vendor.ownerUserId
      : conversation.customerUserId;

  await notify({
    userId: recipientUserId,
    type: "message.received",
    payload: { conversationId, messageId: message.id },
  });

  return serializeMessage(message);
}

export async function markConversationRead(userId: string, conversationId: string) {
  await loadConversation(userId, conversationId);
  const result = await prisma.message.updateMany({
    where: { conversationId, senderUserId: { not: userId }, readAt: null },
    data: { readAt: new Date() },
  });
  return { marked: result.count };
}
