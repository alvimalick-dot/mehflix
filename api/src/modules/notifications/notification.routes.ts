import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../lib/asyncHandler";
import { authenticate } from "../../middleware/auth";
import { validateBody, validateParams, validateQuery } from "../../middleware/validate";
import {
  uuidSchema,
  paginationSchema,
  notificationDeviceRegistrationSchema,
  notificationDeviceRemovalSchema,
} from "@mehflix/shared";
import { prisma } from "../../config/prisma";

const router = Router();
router.use(authenticate);

router.post("/devices", validateBody(notificationDeviceRegistrationSchema), asyncHandler(async (req, res) => {
  await prisma.notificationDevice.upsert({
    where: { token: req.body.token },
    create: { userId: req.auth!.userId, token: req.body.token, platform: req.body.platform },
    update: { userId: req.auth!.userId, platform: req.body.platform, updatedAt: new Date() },
  });
  res.status(200).json({ registered: true });
}));

router.delete("/devices", validateBody(notificationDeviceRemovalSchema), asyncHandler(async (req, res) => {
  const result = await prisma.notificationDevice.deleteMany({
    where: { userId: req.auth!.userId, token: req.body.token },
  });
  res.json({ removed: result.count > 0 });
}));

router.get("/", validateQuery(paginationSchema.extend({ unreadOnly: z.coerce.boolean().default(false) })), asyncHandler(async (req, res) => {
  const q = req.query as unknown as { page: number; pageSize: number; unreadOnly: boolean };
  const where = { userId: req.auth!.userId, ...(q.unreadOnly && { readAt: null }) };
  const [total, items] = await Promise.all([
    prisma.notification.count({ where }),
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
    }),
  ]);
  res.json({ total, page: q.page, pageSize: q.pageSize, data: items });
}));

router.post("/:id/read", validateParams(z.object({ id: uuidSchema })), asyncHandler(async (req, res) => {
  await prisma.notification.updateMany({
    where: { id: req.params.id, userId: req.auth!.userId },
    data: { readAt: new Date() },
  });
  res.json({ read: true });
}));

router.post("/read-all", asyncHandler(async (req, res) => {
  await prisma.notification.updateMany({
    where: { userId: req.auth!.userId, readAt: null },
    data: { readAt: new Date() },
  });
  res.json({ read: true });
}));

export default router;
