import type { Prisma, TrustTier, VerificationStatus } from "@prisma/client";

export const vendorPublicInclude = {
  category: { include: { fieldDefinitions: { select: { key: true } } } },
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
    pricingMode: p.pricingMode === "quote" ? "on_request" : p.pricingMode,
    priceAmount: p.priceAmount !== null && p.pricingMode !== "on_request" && p.pricingMode !== "quote" ? p.priceAmount.toString() : null,
    priceMaxAmount: p.priceMaxAmount !== null && p.pricingMode === "range" ? p.priceMaxAmount.toString() : null,
    priceUnit: p.priceUnit,
    currency: p.currency,
    capacity: p.capacity,
    minGuests: p.minGuests,
    maxGuests: p.maxGuests,
  };
}

/**
 * The single price line shown on cards and profiles, derived from active packages:
 * the lowest "from" price, the widest range, or on_request when nothing is priced.
 */
export function priceDisplay(packages: VendorPublic["packages"]) {
  const priced = packages.filter((p) => p.priceAmount !== null && p.pricingMode !== "on_request" && p.pricingMode !== "quote");
  if (priced.length === 0) return { mode: "on_request" as const, from: null, to: null, unit: null, currency: "PKR" };
  const ranges = priced.filter((p) => p.pricingMode === "range" && p.priceMaxAmount !== null);
  const lowest = priced.reduce((a, b) => (b.priceAmount! < a.priceAmount! ? b : a));
  if (ranges.length > 0 && ranges.length === priced.length) {
    const unit = ranges[0]!.priceUnit;
    const same = ranges.filter((r) => r.priceUnit === unit);
    const from = same.reduce((m, r) => (r.priceAmount! < m ? r.priceAmount! : m), same[0]!.priceAmount!);
    const to = same.reduce((m, r) => (r.priceMaxAmount! > m ? r.priceMaxAmount! : m), same[0]!.priceMaxAmount!);
    return { mode: "range" as const, from: from.toString(), to: to.toString(), unit, currency: lowest.currency };
  }
  return { mode: "starting_from" as const, from: lowest.priceAmount!.toString(), to: null, unit: lowest.priceUnit, currency: lowest.currency };
}

/** Only keys the category defines are public; anything else in `fields` stays private. */
function publicFields(v: VendorPublic): Record<string, unknown> {
  const allowed = new Set(v.category.fieldDefinitions.map((f) => f.key));
  const src = v.fields && typeof v.fields === "object" && !Array.isArray(v.fields) ? (v.fields as Record<string, unknown>) : {};
  return Object.fromEntries(Object.entries(src).filter(([k]) => allowed.has(k)));
}

/**
 * Public (customer-facing) vendor. Managed marketplace: customers never get a
 * vendor's phone, address, owner or contact details — Mehflix is the contact.
 */
export function toPublicVendor(v: VendorPublic) {
  return {
    id: v.id,
    businessName: v.businessName,
    slug: v.slug,
    description: v.description,
    trustTier: v.trustTier as TrustTier,
    verificationStatus: v.verificationStatus as VerificationStatus,
    ratingAvg: Number(v.ratingAvg),
    ratingCount: v.ratingCount,
    category: { id: v.category.id, slug: v.category.slug, name: v.category.name },
    subtype: v.subtype ? { id: v.subtype.id, slug: v.subtype.slug, name: v.subtype.name } : null,
    city: { id: v.city.id, slug: v.city.slug, name: v.city.name },
    packages: v.packages.map(serializePackage),
    priceDisplay: priceDisplay(v.packages),
    media: v.media.map((m) => ({ id: m.id, storagePath: m.storagePath, kind: m.kind, caption: m.caption, sortOrder: m.sortOrder })),
    reviews: v.reviews.map((r) => ({ id: r.id, rating: r.rating, text: r.text, createdAt: r.createdAt })),
    fields: publicFields(v),
    createdAt: v.createdAt,
  };
}

export function toPrivateVendor(v: VendorPrivate) {
  return {
    ...toPublicVendor(v),
    fields: v.fields,
    addressLine: v.addressLine,
    phone: v.phone,
    phoneVerifiedAt: v.phoneVerifiedAt,
    suspendedAt: v.suspendedAt,
    suspendedReason: v.suspendedReason,
    // Only the owner and Mehflix admins get this serializer; customers never do.
    commissionBps: v.commissionBps,
    commissionSetAt: v.commissionSetAt,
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

/**
 * A vendor customers can see and plans can use: approved, not suspended or deleted,
 * and with a commission set by Mehflix. Mirrors public.vendor_is_public() in the database.
 */
export const liveVendorWhere = {
  verificationStatus: "approved",
  suspendedAt: null,
  deletedAt: null,
  commissionBps: { not: null },
} as const satisfies Prisma.VendorWhereInput;
