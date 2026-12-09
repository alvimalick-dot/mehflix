import { Router } from "express";
import { asyncHandler } from "../../lib/asyncHandler";
import { prisma } from "../../config/prisma";

const router = Router();

router.get("/cities", asyncHandler(async (_req, res) => {
  res.json(await prisma.city.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }));
}));

router.get("/categories", asyncHandler(async (_req, res) => {
  res.json(await prisma.vendorCategory.findMany({
    where: { isActive: true },
    include: { subtypes: { where: { isActive: true } }, fieldDefinitions: { orderBy: { sortOrder: "asc" } } },
    orderBy: { sortOrder: "asc" },
  }));
}));

router.get("/event-types", asyncHandler(async (_req, res) => {
  res.json(await prisma.eventType.findMany({
    where: { isActive: true },
    include: {
      categorySuggestions: { include: { category: true }, orderBy: { sortOrder: "asc" } },
      checklistItems: { orderBy: { sortOrder: "asc" } },
    },
    orderBy: { sortOrder: "asc" },
  }));
}));

router.get("/subscription-plans", asyncHandler(async (_req, res) => {
  res.json(await prisma.subscriptionPlan.findMany({ where: { isActive: true }, orderBy: { priceAmount: "asc" } }));
}));

export default router;
