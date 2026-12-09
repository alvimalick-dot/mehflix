import type { Prisma, TrustTier, VerificationStatus } from "@prisma/client";

export const vendorPublicInclude = {
  category: true,
  subtype: true,
  city: true,
  packages: { where: { isActive: true, deletedAt: null } },
  media: { where: { isPublic: true }, orderBy: { sortOrder: "asc" as const } },
  reviews: { where: { moderationStatus: "published" }, orderBy: { createdAt: "desc" as const }, take: 5 },
} satisfies Prisma.VendorInclude;

export const vendorPrivateInclude = {
  ...vendorPublicInclude,
  documents: { where: { deletedAt: null }, orderBy: { createdAt: "desc" as const } },
  verificationEvents: { orderBy: { createdAt: "desc" as const }, take: 10 },
  availability: { orderBy: { startAt: "asc" as const } },
} satisfies Prisma.VendorInclude;

export type VendorPublic = Prisma.VendorGetPayload<{ include: typeof vendorPublicInclude }>;
export type VendorPrivate = Prisma.VendorGetPayload<{ include: typeof vendorPrivateInclude }>;

function serializePackage(p: VendorPublic["packages"][number]) {
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    pricingMode: p.pricingMode,
    priceAmount: p.priceAmount ? p.priceAmount.toString() : null,
    currency: p.currency,
    capacity: p.capacity,
    minGuests: p.minGuests,
    maxGuests: p.maxGuests,
  };
}

export function toPublicVendor(v: VendorPublic) {
  return {
    id: v.id,
    businessName: v.businessName,
    slug: v.slug,
    description: v.description,
    addressLine: v.addressLine,
    phone: null, // hidden until contact unlocked
    trustTier: v.trustTier as TrustTier,
    verificationStatus: v.verificationStatus as VerificationStatus,
    ratingAvg: Number(v.ratingAvg),
    ratingCount: v.ratingCount,
    category: { id: v.category.id, slug: v.category.slug, name: v.category.name },
    subtype: v.subtype ? { id: v.subtype.id, slug: v.subtype.slug, name: v.subtype.name } : null,
    city: { id: v.city.id, slug: v.city.slug, name: v.city.name },
    packages: v.packages.map(serializePackage),
    media: v.media.map((m) => ({ id: m.id, storagePath: m.storagePath, kind: m.kind, caption: m.caption, sortOrder: m.sortOrder })),
    reviews: v.reviews.map((r) => ({ id: r.id, rating: r.rating, text: r.text, createdAt: r.createdAt })),
    fields: v.fields,
    createdAt: v.createdAt,
  };
}

export function toPrivateVendor(v: VendorPrivate) {
  return {
    ...toPublicVendor(v),
    phone: v.phone,
    phoneVerifiedAt: v.phoneVerifiedAt,
    suspendedAt: v.suspendedAt,
    suspendedReason: v.suspendedReason,
    documents: v.documents.map((d) => ({
      id: d.id,
      kind: d.kind,
      mime: d.mime,
      sizeBytes: d.sizeBytes,
      reviewStatus: d.reviewStatus,
      createdAt: d.createdAt,
    })),
    verificationEvents: v.verificationEvents.map((e) => ({
      id: e.id,
      fromStatus: e.fromStatus,
      toStatus: e.toStatus,
      reasonCode: e.reasonCode,
      reasonText: e.reasonText,
      createdAt: e.createdAt,
    })),
    availability: v.availability.map((a) => ({
      id: a.id,
      kind: a.kind,
      startAt: a.startAt,
      endAt: a.endAt,
      timezone: a.timezone,
      note: a.note,
    })),
  };
}
