import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../lib/asyncHandler";
import { authenticate, requireRole } from "../../middleware/auth";
import { validateBody, validateQuery, validateParams } from "../../middleware/validate";
import { searchLimiter, uploadLimiter } from "../../middleware/rateLimit";
import { uuidSchema } from "@mehflix/shared";
import {
  vendorDraftSchema,
  vendorProfilePatchSchema,
  publicVendorQuerySchema,
  documentUploadIntentSchema,
  packageCreateSchema,
  packageUpdateSchema,
} from "@mehflix/shared";
import * as svc from "./vendor.service";

const router = Router();

const vendorIdParam = z.object({ vendorId: uuidSchema });
const slugParam = z.object({ slug: z.string() });

// Public
router.get("/", searchLimiter, validateQuery(publicVendorQuerySchema), asyncHandler(async (req, res) => {
  res.json(await svc.listVendors(req.query as never));
}));

router.get("/:slug", validateParams(slugParam), asyncHandler(async (req, res) => {
  res.json(await svc.getVendorBySlug(req.params.slug));
}));

// Public busy/free days for a profile calendar (no booking details).
router.get(
  "/:slug/calendar",
  validateParams(slugParam),
  validateQuery(z.object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/) })),
  asyncHandler(async (req, res) => {
    res.json(await svc.getVendorCalendar(req.params.slug, String(req.query.month)));
  }),
);

// Authenticated
router.use(authenticate);

router.get("/me/profile", asyncHandler(async (req, res) => {
  res.json(await svc.getMyVendor(req.auth!.userId));
}));

router.get("/me/earnings", asyncHandler(async (req, res) => {
  res.json(await svc.getMyEarnings(req.auth!.userId));
}));

router.post("/", requireRole("vendor"), validateBody(vendorDraftSchema), asyncHandler(async (req, res) => {
  res.status(201).json(await svc.createVendor(req.auth!.userId, req.body));
}));

router.patch("/:vendorId", validateParams(vendorIdParam), validateBody(vendorProfilePatchSchema), asyncHandler(async (req, res) => {
  res.json(await svc.updateVendor(req.auth!.userId, req.params.vendorId, req.body));
}));

router.post("/:vendorId/submit", validateParams(vendorIdParam), asyncHandler(async (req, res) => {
  res.json(await svc.submitForVerification(req.auth!.userId, req.params.vendorId));
}));

// Documents
router.post("/:vendorId/documents/upload-intent", uploadLimiter, validateParams(vendorIdParam), validateBody(documentUploadIntentSchema), asyncHandler(async (req, res) => {
  res.json(await svc.getUploadIntent(req.auth!.userId, req.params.vendorId, req.body));
}));

router.get("/:vendorId/documents/:docId/url", validateParams(vendorIdParam.extend({ docId: uuidSchema })), asyncHandler(async (req, res) => {
  res.json(await svc.getSignedDocumentUrl(req.params.vendorId, req.params.docId));
}));

// Packages


router.post("/:vendorId/packages", validateParams(vendorIdParam), validateBody(packageCreateSchema), asyncHandler(async (req, res) => {
  res.status(201).json(await svc.createPackage(req.auth!.userId, req.params.vendorId, req.body));
}));

router.patch("/:vendorId/packages/:packageId", validateParams(vendorIdParam.extend({ packageId: uuidSchema })), validateBody(packageUpdateSchema), asyncHandler(async (req, res) => {
  res.json(await svc.updatePackage(req.auth!.userId, req.params.vendorId, req.params.packageId, req.body));
}));

router.delete("/:vendorId/packages/:packageId", validateParams(vendorIdParam.extend({ packageId: uuidSchema })), asyncHandler(async (req, res) => {
  res.json(await svc.deletePackage(req.auth!.userId, req.params.vendorId, req.params.packageId));
}));

// Media
router.post("/:vendorId/media/upload-url", uploadLimiter, validateParams(vendorIdParam), validateBody(z.object({ mime: z.enum(["image/jpeg", "image/png", "image/webp", "video/mp4"]) })), asyncHandler(async (req, res) => {
  res.json(await svc.getMediaUploadUrl(req.auth!.userId, req.params.vendorId, req.body.mime));
}));

router.post("/:vendorId/media", validateParams(vendorIdParam), validateBody(z.object({ storagePath: z.string(), kind: z.enum(["gallery", "cover", "video"]), caption: z.string().optional() })), asyncHandler(async (req, res) => {
  res.status(201).json(await svc.confirmMedia(req.auth!.userId, req.params.vendorId, req.body));
}));

router.delete("/:vendorId/media/:mediaId", validateParams(vendorIdParam.extend({ mediaId: uuidSchema })), asyncHandler(async (req, res) => {
  res.json(await svc.deleteMedia(req.auth!.userId, req.params.vendorId, req.params.mediaId));
}));

// Availability
router.get("/:vendorId/availability", validateParams(vendorIdParam), asyncHandler(async (req, res) => {
  res.json(await svc.listAvailability(req.auth!.userId, req.params.vendorId));
}));

router.post("/:vendorId/availability", validateParams(vendorIdParam), validateBody(z.object({ kind: z.enum(["available", "blackout"]), startAt: z.string().datetime(), endAt: z.string().datetime(), timezone: z.string().optional(), note: z.string().optional() })), asyncHandler(async (req, res) => {
  res.status(201).json(await svc.addAvailability(req.auth!.userId, req.params.vendorId, req.body));
}));

router.delete("/:vendorId/availability/:availId", validateParams(vendorIdParam.extend({ availId: uuidSchema })), asyncHandler(async (req, res) => {
  res.json(await svc.deleteAvailability(req.auth!.userId, req.params.vendorId, req.params.availId));
}));

// Favourites
router.post("/:vendorId/favourite", validateParams(z.object({ vendorId: uuidSchema })), asyncHandler(async (req, res) => {
  res.json(await svc.toggleFavourite(req.auth!.userId, req.params.vendorId));
}));

export default router;
