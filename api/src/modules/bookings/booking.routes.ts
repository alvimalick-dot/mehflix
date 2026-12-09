import { Router, type RequestHandler } from "express";
import { ForbiddenError } from "../../lib/errors";
import { z } from "zod";
import { asyncHandler } from "../../lib/asyncHandler";
import { authenticate } from "../../middleware/auth";
import { validateBody, validateParams, validateQuery } from "../../middleware/validate";
import { uuidSchema } from "@mehflix/shared";
import * as svc from "./booking.service";

const router = Router();
router.use(authenticate);

const bookingIdParam = z.object({ bookingId: uuidSchema });

const createBookingBody = z.object({
  vendorId: uuidSchema,
  eventSessionId: uuidSchema,
  packageId: uuidSchema.optional(),
  quoteId: uuidSchema.optional(),
  startAt: z.string().datetime(),
  endAt: z.string().datetime(),
  timezone: z.string().default("Asia/Karachi"),
  agreedAmount: z.number().int().positive(),
  idempotencyKey: z.string().max(128).optional(),
});

// Static paths must be declared before "/:bookingId" so they are not captured
// by the id route and rejected as invalid UUIDs.
router.get("/", validateQuery(z.object({ role: z.enum(["customer", "vendor"]).default("customer") })), asyncHandler(async (req, res) => {
  const q = req.query as { role: "customer" | "vendor" };
  res.json(await svc.listBookings(req.auth!.userId, q.role));
}));

/**
 * Managed marketplace: customers no longer book or request quotes from vendors
 * directly — they send a plan to the Mehflix team (/api/plans). These legacy
 * self-service endpoints stay for staff/tests only.
 */
const managedOnly: RequestHandler = (req, _res, next) => {
  const roles = req.auth?.roles ?? [];
  if (roles.includes("super_admin") || roles.includes("coordinator")) { next(); return; }
  next(new ForbiddenError("Bookings are arranged by the Mehflix team. Build your plan and send it to us."));
};

router.post("/", managedOnly, validateBody(createBookingBody), asyncHandler(async (req, res) => {
  res.status(201).json(await svc.createBooking(req.auth!.userId, req.body));
}));

// Quote requests (customer side)
router.get("/quote-requests", asyncHandler(async (req, res) => {
  res.json(await svc.listQuoteRequests(req.auth!.userId));
}));

router.post("/quote-requests", managedOnly, validateBody(z.object({
  eventSessionId: uuidSchema,
  title: z.string().trim().min(2).max(200),
  message: z.string().trim().min(10).max(2000),
  vendorIds: z.array(uuidSchema).min(1).max(10),
  idempotencyKey: z.string().max(128).optional(),
})), asyncHandler(async (req, res) => {
  res.status(201).json(await svc.createQuoteRequest(req.auth!.userId, req.body));
}));

// Inquiries (vendor side)
router.get("/inquiries", validateQuery(z.object({
  status: z.enum(["open", "responded", "closed", "expired"]).optional(),
})), asyncHandler(async (req, res) => {
  const q = req.query as { status?: string };
  res.json(await svc.listVendorInquiries(req.auth!.userId, q.status));
}));

// Quotes
router.post("/inquiries/:inquiryId/quotes", managedOnly, validateParams(z.object({ inquiryId: uuidSchema })), validateBody(z.object({
  subtotalAmount: z.number().int().positive(),
  currency: z.string().length(3).default("PKR"),
  expiresAt: z.string().datetime().optional(),
  terms: z.string().max(2000).optional(),
  items: z.array(z.object({
    label: z.string().trim().min(1).max(200),
    quantity: z.number().int().positive(),
    unitAmount: z.number().int().nonnegative(),
    amount: z.number().int().nonnegative(),
  })).min(1),
})), asyncHandler(async (req, res) => {
  res.status(201).json(await svc.submitQuote(req.auth!.userId, req.params.inquiryId, req.body));
}));

router.post("/quotes/:quoteId/accept", managedOnly, validateParams(z.object({ quoteId: uuidSchema })), asyncHandler(async (req, res) => {
  res.json(await svc.acceptQuote(req.auth!.userId, req.params.quoteId));
}));

// Booking by id
router.get("/:bookingId", validateParams(bookingIdParam), asyncHandler(async (req, res) => {
  res.json(await svc.getBooking(req.auth!.userId, req.params.bookingId));
}));

router.post("/:bookingId/transition", validateParams(bookingIdParam), validateBody(z.object({
  status: z.string(),
  reason: z.string().max(2000).optional(),
})), asyncHandler(async (req, res) => {
  res.json(await svc.transitionBooking(req.auth!.userId, req.params.bookingId, req.body.status, req.body.reason));
}));

export default router;
