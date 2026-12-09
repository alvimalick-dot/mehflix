import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../lib/asyncHandler";
import { authenticate } from "../../middleware/auth";
import { validateBody, validateParams, validateQuery } from "../../middleware/validate";
import { uuidSchema } from "@mehflix/shared";
import * as svc from "./event.service";

const router = Router();
router.use(authenticate);

const eventIdParam = z.object({ eventId: uuidSchema });
const sessionParam = eventIdParam.extend({ sessionId: uuidSchema });

const createEventBody = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2000).optional(),
  typeCode: z.string().optional(),
  citySlug: z.string().optional(),
  guestCount: z.number().int().positive().optional(),
  budgetMin: z.number().int().nonnegative().optional(),
  budgetMax: z.number().int().nonnegative().optional(),
  startsOn: z.string().date().optional(),
  endsOn: z.string().date().optional(),
  companyId: uuidSchema.optional(),
});

const sessionBody = z.object({
  kind: z.string().trim().max(80).optional(),
  name: z.string().trim().max(160).optional(),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  timezone: z.string().default("Asia/Karachi"),
  citySlug: z.string().optional(),
  venueText: z.string().trim().max(300).optional(),
  guestCount: z.number().int().positive().optional(),
});

router.get("/", asyncHandler(async (req, res) => {
  res.json(await svc.listEvents(req.auth!.userId));
}));

router.post("/", validateBody(createEventBody), asyncHandler(async (req, res) => {
  res.status(201).json(await svc.createEvent(req.auth!.userId, req.body));
}));

router.get("/:eventId", validateParams(eventIdParam), asyncHandler(async (req, res) => {
  res.json(await svc.getEvent(req.auth!.userId, req.params.eventId));
}));

router.patch("/:eventId", validateParams(eventIdParam), validateBody(createEventBody.partial()), asyncHandler(async (req, res) => {
  res.json(await svc.updateEvent(req.auth!.userId, req.params.eventId, req.body));
}));

router.delete("/:eventId", validateParams(eventIdParam), asyncHandler(async (req, res) => {
  res.json(await svc.deleteEvent(req.auth!.userId, req.params.eventId));
}));

// Sessions
router.post("/:eventId/sessions", validateParams(eventIdParam), validateBody(sessionBody), asyncHandler(async (req, res) => {
  res.status(201).json(await svc.addSession(req.auth!.userId, req.params.eventId, req.body));
}));

router.patch("/:eventId/sessions/:sessionId", validateParams(sessionParam), validateBody(sessionBody.partial()), asyncHandler(async (req, res) => {
  res.json(await svc.updateSession(req.auth!.userId, req.params.eventId, req.params.sessionId, req.body));
}));

router.delete("/:eventId/sessions/:sessionId", validateParams(sessionParam), asyncHandler(async (req, res) => {
  res.json(await svc.deleteSession(req.auth!.userId, req.params.eventId, req.params.sessionId));
}));

// Shortlists
router.get("/:eventId/sessions/:sessionId/shortlists", validateParams(sessionParam), asyncHandler(async (req, res) => {
  res.json(await svc.listShortlists(req.auth!.userId, req.params.eventId, req.params.sessionId));
}));

router.post("/:eventId/sessions/:sessionId/shortlists", validateParams(sessionParam), validateBody(z.object({ vendorId: uuidSchema, packageId: uuidSchema.optional() })), asyncHandler(async (req, res) => {
  res.status(201).json(await svc.addShortlist(req.auth!.userId, req.params.eventId, req.params.sessionId, req.body.vendorId, req.body.packageId));
}));

router.delete("/:eventId/shortlists/:shortlistId", validateParams(eventIdParam.extend({ shortlistId: uuidSchema })), asyncHandler(async (req, res) => {
  res.json(await svc.removeShortlist(req.auth!.userId, req.params.eventId, req.params.shortlistId));
}));

// Checklist
router.post("/:eventId/checklist/:itemId/complete", validateParams(eventIdParam.extend({ itemId: uuidSchema })), asyncHandler(async (req, res) => {
  res.json(await svc.completeChecklistItem(req.auth!.userId, req.params.eventId, req.params.itemId));
}));

export default router;
