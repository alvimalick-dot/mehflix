import { Router, type RequestHandler } from "express";
import { ForbiddenError } from "../../lib/errors";
import { z } from "zod";
import { asyncHandler } from "../../lib/asyncHandler";
import { authenticate } from "../../middleware/auth";
import { validateBody, validateParams, validateQuery } from "../../middleware/validate";
import { uuidSchema } from "@mehflix/shared";
import * as svc from "./messaging.service";

const router = Router();
router.use(authenticate);

const conversationIdParam = z.object({ conversationId: uuidSchema });

const createConversationBody = z.object({
  vendorId: uuidSchema,
  eventSessionId: uuidSchema.optional(),
  message: z.string().trim().min(1).max(4000).optional(),
});

const sendMessageBody = z.object({
  body: z.string().trim().min(1).max(4000),
  attachmentRef: z.string().trim().max(500).optional(),
});

const messagesQuery = z.object({
  before: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

router.get("/", asyncHandler(async (req, res) => {
  res.json(await svc.listConversations(req.auth!.userId));
}));

/** Managed marketplace: no new customer<->vendor chats. Customers talk to the Mehflix team on their plan. */
const directChatClosed: RequestHandler = (_req, _res, next) => {
  next(new ForbiddenError("Messages go through the Mehflix team. Open your plan to chat with us."));
};

router.post("/", directChatClosed, validateBody(createConversationBody), asyncHandler(async (req, res) => {
  res.status(201).json(await svc.createConversation(req.auth!.userId, req.body));
}));

router.get("/:conversationId/messages", validateParams(conversationIdParam), validateQuery(messagesQuery), asyncHandler(async (req, res) => {
  res.json(await svc.getMessages(req.auth!.userId, req.params.conversationId, req.query as never));
}));

router.post("/:conversationId/messages", directChatClosed, validateParams(conversationIdParam), validateBody(sendMessageBody), asyncHandler(async (req, res) => {
  res.status(201).json(await svc.sendMessage(req.auth!.userId, req.params.conversationId, req.body));
}));

router.post("/:conversationId/read", validateParams(conversationIdParam), asyncHandler(async (req, res) => {
  res.json(await svc.markConversationRead(req.auth!.userId, req.params.conversationId));
}));

export default router;
