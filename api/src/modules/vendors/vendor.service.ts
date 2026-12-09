import slugify from "slugify";
import { prisma } from "../../config/prisma";
import { supabaseAdmin } from "../../config/supabase";
import { env } from "../../config/env";
import { canTransition, VERIFICATION_TRANSITIONS } from "@mehflix/shared";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnprocessableError,
} from "../../lib/errors";
import { notify } from "../../lib/notify";
import { audit } from "../../lib/audit";
import type { VendorDraftInput, VendorProfilePatch, DocumentUploadIntent } from "@mehflix/shared";
import {
  vendorPublicInclude,
  vendorPrivateInclude,
  toPublicVendor,
  toPrivateVendor,
} from "./vendor.serialize";

function makeSlug(name: string): string {
  return slugify(name, { lower: true, strict: true });
}

async function uniqueSlug(base: string): Promise<string> {
  let slug = base;
  let i = 0;
  while (await prisma.vendor.findUnique({ where: { slug } })) {
    i++;
    slug = `${base}-${i}`;
  }
  return slug;
}

export async function createVendor(userId: string, input: VendorDraftInput) {
  const [category, city] = await Promise.all([
    prisma.vendorCategory.findUnique({ where: { slug: input.categorySlug } }),
    prisma.city.findUnique({ where: { slug: input.citySlug } }),
  ]);
  if (!category || !category.isActive) throw new BadRequestError("Category not found or inactive.");
  if (!city || !city.isActive) throw new BadRequestError("City not found or inactive.");

  const subtype = input.subtypeSlug
    ? await prisma.vendorSubtype.findFirst({ where: { slug: input.subtypeSlug, categoryId: category.id } })
    : null;

  const existing = await prisma.vendor.findFirst({ where: { ownerUserId: userId, deletedAt: null } });
  if (existing) throw new ConflictError("You already have a vendor profile.");

  const slug = await uniqueSlug(makeSlug(input.businessName));

  const vendor = await prisma.vendor.create({
    data: {
      ownerUserId: userId,
      categoryId: category.id,
      subtypeId: subtype?.id ?? null,
      cityId: city.id,
      businessName: input.businessName,
      slug,
      description: input.description ?? null,
      addressLine: input.addressLine ?? null,
      phone: input.phone ?? null,
      fields: (input.fields ?? {}) as never,
    },
    include: vendorPrivateInclude,
  });

  await notify({ userId, type: "vendor.created", payload: { vendorId: vendor.id } });
  return toPrivateVendor(vendor);
}

export async function getVendorBySlug(slug: string) {
  const vendor = await prisma.vendor.findUnique({ where: { slug }, include: vendorPublicInclude });
  if (!vendor || vendor.deletedAt) throw new NotFoundError("Vendor not found.");
  if (vendor.verificationStatus !== "approved" || vendor.suspendedAt) throw new NotFoundError("Vendor not found.");
  return toPublicVendor(vendor);
}

export async function getMyVendor(userId: string) {
  const vendor = await prisma.vendor.findFirst({
    where: { ownerUserId: userId, deletedAt: null },
    include: vendorPrivateInclude,
  });
  if (!vendor) throw new NotFoundError("Vendor profile not found.");
  return toPrivateVendor(vendor);
}

export async function getMyEarnings(userId: string) {
  const vendor = await prisma.vendor.findFirst({
    where: { ownerUserId: userId, deletedAt: null },
    select: { id: true },
  });
  if (!vendor) throw new NotFoundError("Vendor profile not found.");

  const [paid, refunded, completedBookings] = await Promise.all([
    prisma.payment.aggregate({
      where: { booking: { vendorId: vendor.id }, status: "succeeded" },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    prisma.refund.aggregate({
      where: { booking: { vendorId: vendor.id }, status: "succeeded" },
      _sum: { amount: true },
    }),
    prisma.booking.count({ where: { vendorId: vendor.id, status: "completed", deletedAt: null } }),
  ]);

  const grossPaid = paid._sum.amount ?? 0n;
  const totalRefunded = refunded._sum.amount ?? 0n;

  return {
    vendorId: vendor.id,
    currency: "PKR",
    grossPaid: grossPaid.toString(),
    refunded: totalRefunded.toString(),
    netPaid: (grossPaid - totalRefunded).toString(),
    paymentCount: paid._count._all,
    completedBookings,
  };
}

export async function updateVendor(userId: string, vendorId: string, patch: VendorProfilePatch) {
  const vendor = await prisma.vendor.findUnique({ where: { id: vendorId } });
  if (!vendor || vendor.deletedAt) throw new NotFoundError("Vendor not found.");
  if (vendor.ownerUserId !== userId) throw new ForbiddenError();

  const categoryId = patch.categorySlug
    ? (await prisma.vendorCategory.findUnique({ where: { slug: patch.categorySlug } }))?.id
    : undefined;
  const cityId = patch.citySlug
    ? (await prisma.city.findUnique({ where: { slug: patch.citySlug } }))?.id
    : undefined;

  const updated = await prisma.vendor.update({
    where: { id: vendorId },
    data: {
      ...(patch.businessName && { businessName: patch.businessName }),
      ...(patch.description !== undefined && { description: patch.description }),
      ...(patch.addressLine !== undefined && { addressLine: patch.addressLine }),
      ...(patch.phone !== undefined && { phone: patch.phone }),
      ...(patch.fields && { fields: patch.fields as never }),
      ...(categoryId && { categoryId }),
      ...(cityId && { cityId }),
    },
    include: vendorPrivateInclude,
  });
  return toPrivateVendor(updated);
}

export async function getUploadIntent(userId: string, vendorId: string, intent: DocumentUploadIntent) {
  const vendor = await prisma.vendor.findUnique({ where: { id: vendorId } });
  if (!vendor || vendor.deletedAt) throw new NotFoundError("Vendor not found.");
  if (vendor.ownerUserId !== userId) throw new ForbiddenError();

  const path = `${vendorId}/${Date.now()}-${intent.kind}`;
  const { data, error } = await supabaseAdmin.storage
    .from(env.SUPABASE_DOCUMENTS_BUCKET)
    .createSignedUploadUrl(path);

  if (error || !data) throw new BadRequestError("Could not create upload URL.");

  const doc = await prisma.vendorDocument.create({
    data: {
      vendorId,
      kind: intent.kind,
      storagePath: path,
      mime: intent.mime,
      sizeBytes: intent.sizeBytes,
    },
  });

  return { docId: doc.id, uploadUrl: data.signedUrl, path };
}

export async function submitForVerification(userId: string, vendorId: string) {
  const vendor = await prisma.vendor.findUnique({ where: { id: vendorId } });
  if (!vendor || vendor.deletedAt) throw new NotFoundError("Vendor not found.");
  if (vendor.ownerUserId !== userId) throw new ForbiddenError();

  const allowed: string[] = ["draft", "rejected", "needs_more_info"];
  if (!allowed.includes(vendor.verificationStatus)) {
    throw new UnprocessableError(`Cannot submit from status: ${vendor.verificationStatus}`);
  }

  const docs = await prisma.vendorDocument.count({ where: { vendorId, deletedAt: null } });
  if (docs === 0) throw new BadRequestError("Upload at least one document before submitting.");

  const from = vendor.verificationStatus as keyof typeof VERIFICATION_TRANSITIONS;
  if (!canTransition(VERIFICATION_TRANSITIONS, from, "submitted")) {
    throw new UnprocessableError("Invalid verification transition.");
  }

  await prisma.vendor.update({ where: { id: vendorId }, data: { verificationStatus: "submitted" } });
  await prisma.verificationEvent.create({
    data: { vendorId, fromStatus: vendor.verificationStatus, toStatus: "submitted", actorUserId: userId },
  });

  await notify({ userId, type: "vendor.submitted", payload: { vendorId } });
  return { submitted: true };
}

export async function listVendors(query: {
  category?: string; city?: string; subtype?: string; q?: string;
  minRating?: number; guests?: number; budgetMinMinor?: number; budgetMaxMinor?: number;
  sort?: string; page: number; pageSize: number;
}) {
  const where = {
    verificationStatus: "approved" as const,
    suspendedAt: null,
    deletedAt: null,
    ...(query.category && { category: { slug: query.category } }),
    ...(query.city && { city: { slug: query.city } }),
    ...(query.subtype && { subtype: { slug: query.subtype } }),
    ...(query.minRating && { ratingAvg: { gte: query.minRating } }),
    ...(query.q && {
      OR: [
        { businessName: { contains: query.q, mode: "insensitive" as const } },
        { description: { contains: query.q, mode: "insensitive" as const } },
      ],
    }),
  };

  const orderBy =
    query.sort === "rating"
      ? { ratingAvg: "desc" as const }
      : query.sort === "newest"
        ? { createdAt: "desc" as const }
        : { rankingScore: "desc" as const };

  const [total, vendors] = await Promise.all([
    prisma.vendor.count({ where }),
    prisma.vendor.findMany({
      where,
      include: vendorPublicInclude,
      orderBy,
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);

  return { total, page: query.page, pageSize: query.pageSize, data: vendors.map(toPublicVendor) };
}

// Packages
export async function createPackage(userId: string, vendorId: string, input: {
  name: string; description?: string; pricingMode: "fixed" | "quote";
  priceAmount?: number; capacity?: number; minGuests?: number; maxGuests?: number;
}) {
  const vendor = await prisma.vendor.findUnique({ where: { id: vendorId } });
  if (!vendor || vendor.deletedAt) throw new NotFoundError("Vendor not found.");
  if (vendor.ownerUserId !== userId) throw new ForbiddenError();

  return prisma.package.create({
    data: {
      vendorId,
      name: input.name,
      description: input.description ?? null,
      pricingMode: input.pricingMode,
      priceAmount: input.priceAmount ? BigInt(input.priceAmount) : null,
      capacity: input.capacity ?? null,
      minGuests: input.minGuests ?? null,
      maxGuests: input.maxGuests ?? null,
    },
  });
}

export async function updatePackage(userId: string, vendorId: string, packageId: string, input: Partial<{
  name: string; description: string; pricingMode: "fixed" | "quote";
  priceAmount: number; capacity: number; minGuests: number; maxGuests: number; isActive: boolean;
}>) {
  const vendor = await prisma.vendor.findUnique({ where: { id: vendorId } });
  if (!vendor || vendor.deletedAt) throw new NotFoundError("Vendor not found.");
  if (vendor.ownerUserId !== userId) throw new ForbiddenError();

  return prisma.package.update({
    where: { id: packageId },
    data: {
      ...(input.name && { name: input.name }),
      ...(input.description !== undefined && { description: input.description }),
      ...(input.pricingMode && { pricingMode: input.pricingMode }),
      ...(input.priceAmount !== undefined && { priceAmount: BigInt(input.priceAmount) }),
      ...(input.capacity !== undefined && { capacity: input.capacity }),
      ...(input.isActive !== undefined && { isActive: input.isActive }),
    },
  });
}

export async function deletePackage(userId: string, vendorId: string, packageId: string) {
  const vendor = await prisma.vendor.findUnique({ where: { id: vendorId } });
  if (!vendor || vendor.deletedAt) throw new NotFoundError("Vendor not found.");
  if (vendor.ownerUserId !== userId) throw new ForbiddenError();
  await prisma.package.update({ where: { id: packageId }, data: { deletedAt: new Date(), isActive: false } });
  return { deleted: true };
}

// Media
export async function getMediaUploadUrl(userId: string, vendorId: string, mime: string) {
  const vendor = await prisma.vendor.findUnique({ where: { id: vendorId } });
  if (!vendor || vendor.deletedAt) throw new NotFoundError("Vendor not found.");
  if (vendor.ownerUserId !== userId) throw new ForbiddenError();

  const path = `${vendorId}/${Date.now()}-media`;
  const { data, error } = await supabaseAdmin.storage
    .from(env.SUPABASE_MEDIA_BUCKET)
    .createSignedUploadUrl(path);

  if (error || !data) throw new BadRequestError("Could not create upload URL.");
  return { uploadUrl: data.signedUrl, path };
}

export async function confirmMedia(userId: string, vendorId: string, input: {
  storagePath: string; kind: "gallery" | "cover" | "video"; caption?: string;
}) {
  const vendor = await prisma.vendor.findUnique({ where: { id: vendorId } });
  if (!vendor || vendor.deletedAt) throw new NotFoundError("Vendor not found.");
  if (vendor.ownerUserId !== userId) throw new ForbiddenError();

  return prisma.vendorMedia.create({
    data: { vendorId, storagePath: input.storagePath, kind: input.kind, caption: input.caption ?? null },
  });
}

export async function deleteMedia(userId: string, vendorId: string, mediaId: string) {
  const vendor = await prisma.vendor.findUnique({ where: { id: vendorId } });
  if (!vendor || vendor.deletedAt) throw new NotFoundError("Vendor not found.");
  if (vendor.ownerUserId !== userId) throw new ForbiddenError();
  await prisma.vendorMedia.delete({ where: { id: mediaId } });
  return { deleted: true };
}

// Availability
export async function listAvailability(userId: string, vendorId: string) {
  const vendor = await prisma.vendor.findUnique({ where: { id: vendorId } });
  if (!vendor || vendor.deletedAt) throw new NotFoundError("Vendor not found.");
  if (vendor.ownerUserId !== userId) throw new ForbiddenError();
  return prisma.availability.findMany({ where: { vendorId }, orderBy: { startAt: "asc" } });
}

export async function addAvailability(userId: string, vendorId: string, input: {
  kind: "available" | "blackout"; startAt: string; endAt: string; timezone?: string; note?: string;
}) {
  const vendor = await prisma.vendor.findUnique({ where: { id: vendorId } });
  if (!vendor || vendor.deletedAt) throw new NotFoundError("Vendor not found.");
  if (vendor.ownerUserId !== userId) throw new ForbiddenError();

  return prisma.availability.create({
    data: {
      vendorId,
      kind: input.kind,
      startAt: new Date(input.startAt),
      endAt: new Date(input.endAt),
      timezone: input.timezone ?? "Asia/Karachi",
      note: input.note ?? null,
    },
  });
}

export async function deleteAvailability(userId: string, vendorId: string, availId: string) {
  const vendor = await prisma.vendor.findUnique({ where: { id: vendorId } });
  if (!vendor || vendor.deletedAt) throw new NotFoundError("Vendor not found.");
  if (vendor.ownerUserId !== userId) throw new ForbiddenError();
  await prisma.availability.delete({ where: { id: availId } });
  return { deleted: true };
}

// Favourites
export async function toggleFavourite(userId: string, vendorId: string) {
  const existing = await prisma.favourite.findUnique({
    where: { customerUserId_vendorId: { customerUserId: userId, vendorId } },
  });
  if (existing) {
    await prisma.favourite.delete({ where: { customerUserId_vendorId: { customerUserId: userId, vendorId } } });
    return { favourited: false };
  }
  await prisma.favourite.create({ data: { customerUserId: userId, vendorId } });
  return { favourited: true };
}

export async function getSignedDocumentUrl(vendorId: string, docId: string) {
  const doc = await prisma.vendorDocument.findUnique({ where: { id: docId } });
  if (!doc || doc.vendorId !== vendorId) throw new NotFoundError("Document not found.");

  const { data, error } = await supabaseAdmin.storage
    .from(env.SUPABASE_DOCUMENTS_BUCKET)
    .createSignedUrl(doc.storagePath, 300);

  if (error || !data) throw new BadRequestError("Could not generate signed URL.");
  return { url: data.signedUrl, expiresIn: 300 };
}

export { audit };
