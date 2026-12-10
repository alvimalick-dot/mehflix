import { ApiError, api, describeApiError } from "./client";

export type ManagedVendorRequest = {
  itemId: string;
  planId: string;
  eventType: { code: string; name: string } | null;
  session: { id: string; name: string | null; startsAt: string; endsAt: string } | null;
  city: string | null;
  guestCount: number | null;
  customerFirstName: string | null;
  customerNotes: string | null;
  package: { id: string; name: string } | null;
  vendorStatus: "pending" | "confirmed" | "declined" | "replaced";
  vendorCostMinor: string | null;
  planStatus: string;
  coordinatorName?: string | null;
};

export type ManagedVendorBooking = {
  id: string;
  startsAt: string;
  endsAt: string;
  eventType: { code: string; name: string } | null;
  city: string | null;
  guestCount: number | null;
  customerFirstName: string | null;
  package: { id: string; name: string } | null;
  status: string;
  /** Booking price and Mehflix's commission; null on bookings from before commissions. */
  priceMinor: string | null;
  commissionMinor: string | null;
  /** What Mehflix pays you: price minus commission. */
  vendorCostMinor: string | null;
  eventManager: { name: string | null; phone: string | null } | null;
};

export type VendorProfile = {
  id: string;
  businessName: string;
  description: string | null;
  category: { id: string; slug: string; name: string };
  city: { id: string; slug: string; name: string };
  fields: Record<string, unknown>;
  verificationStatus: string;
  /** Mehflix's commission on this vendor's bookings (basis points); null until Mehflix sets it. */
  commissionBps: number | null;
  packages: Array<{
    id: string;
    name: string;
    description: string | null;
    pricingMode: string;
    priceAmount: string | null;
    priceMaxAmount: string | null;
    priceUnit: string | null;
  }>;
  media: Array<{ id: string; kind: string; url: string; caption: string | null }>;
};

export type VendorEarnings = {
  managedOwedMinor: string;
  managedUpcomingMinor: string;
  managedOwedBookings: number;
  managedUpcomingBookings: number;
  grossPaid: string;
  refunded: string;
  netPaid: string;
  paymentCount: number;
};

export type VendorSetupProfile = {
  id: string;
  name: string;
  categorySlug: string;
  subtypeSlug: string;
  citySlug: string;
  phone: string;
  fields: Record<string, unknown>;
  documents: Array<{ id: string; kind: string; reviewStatus: string; createdAt: string }>;
};

export type VendorVerification = {
  id: string;
  businessName: string;
  verificationStatus: string;
  trustTier: "listed" | "verified" | "trusted";
  documents: Array<{ id: string; kind: string; reviewStatus: string; createdAt: string }>;
  events: Array<{ id: string; toStatus: string; reasonText: string | null; createdAt: string }>;
};

export type VendorSetupOptions = {
  profile: VendorSetupProfile | null;
  categories: Array<{ slug: string; name: string; subtypes: Array<{ slug: string; name: string }> }>;
  cities: Array<{ slug: string; name: string }>;
};

export type VendorNotification = {
  id: string;
  unread: boolean;
  createdAt: string;
  title: string;
  body: string;
  href: string;
};

export type VendorSubscriptionPlan = {
  id: string;
  name: string;
  price: string;
  features: string[];
};

export type LoadOrError<T> = { ok: true; data: T } | { ok: false; error: string };

export async function loadOrError<T>(fetcher: () => Promise<T>): Promise<LoadOrError<T>> {
  try {
    return { ok: true, data: await fetcher() };
  } catch (error) {
    return { ok: false, error: describeApiError(error) };
  }
}

export const getManagedVendorRequests = (status = "all") =>
  api<ManagedVendorRequest[]>("/api/vendor/requests", { auth: "required", query: { status } });

export const getManagedVendorRequest = (itemId: string) =>
  api<ManagedVendorRequest>(`/api/vendor/requests/${encodeURIComponent(itemId)}`, { auth: "required" });

export const getManagedVendorBookings = () =>
  api<ManagedVendorBooking[]>("/api/vendor/bookings", { auth: "required" });

export async function getVendorProfile(): Promise<VendorProfile> {
  const profile = await api<Omit<VendorProfile, "media"> & {
    media: Array<{ id: string; kind: string; storagePath: string; caption: string | null }>;
  }>("/api/vendors/me/profile", { auth: "required" });
  const mediaBase = (
    process.env.MEHFLIX_MEDIA_BASE_URL ??
    `${process.env.MEHFLIX_SUPABASE_URL ?? "http://127.0.0.1:54321"}/storage/v1/object/public/vendor-media`
  ).replace(/\/$/, "");
  return {
    id: profile.id,
    businessName: profile.businessName,
    description: profile.description,
    commissionBps: typeof profile.commissionBps === "number" ? profile.commissionBps : null,
    category: { id: profile.category.id, slug: profile.category.slug, name: profile.category.name },
    city: { id: profile.city.id, slug: profile.city.slug, name: profile.city.name },
    fields: {
      ...(typeof profile.fields.offers === "string" ? { offers: profile.fields.offers } : {}),
      ...(typeof profile.fields.serviceCities === "string" ? { serviceCities: profile.fields.serviceCities } : {}),
    },
    verificationStatus: profile.verificationStatus,
    packages: profile.packages.map((item) => ({
      id: item.id,
      name: item.name,
      description: item.description,
      pricingMode: item.pricingMode,
      priceAmount: item.priceAmount,
      priceMaxAmount: item.priceMaxAmount,
      priceUnit: item.priceUnit,
    })),
    media: profile.media.map((item) => ({
      id: item.id,
      kind: item.kind,
      url: /^https?:\/\//.test(item.storagePath) ? item.storagePath : `${mediaBase}/${item.storagePath.replace(/^\//, "")}`,
      caption: item.caption,
    })),
  };
}

export const getVendorEarnings = () => api<VendorEarnings>("/api/vendors/me/earnings", { auth: "required" });

export async function getVendorSetupOptions(): Promise<VendorSetupOptions> {
  const [profile, categories, cities] = await Promise.all([
    api<{
      id: string;
      businessName: string;
      category: { slug: string };
      subtype: { slug: string } | null;
      city: { slug: string };
      phone: string | null;
      fields: Record<string, unknown>;
      documents: VendorSetupProfile["documents"];
    }>("/api/vendors/me/profile", { auth: "required" }).catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 404) return null;
      throw error;
    }),
    api<VendorSetupOptions["categories"]>("/api/config/categories", { auth: "none", revalidate: 300 }),
    api<VendorSetupOptions["cities"]>("/api/config/cities", { auth: "none", revalidate: 300 }),
  ]);
  return {
    profile: profile
      ? {
          id: profile.id,
          name: profile.businessName,
          categorySlug: profile.category.slug,
          subtypeSlug: profile.subtype?.slug ?? "",
          citySlug: profile.city.slug,
          phone: profile.phone ?? "",
          fields: {
            ...(typeof profile.fields.serviceRadius === "string" ? { serviceRadius: profile.fields.serviceRadius } : {}),
            ...(typeof profile.fields.capacityNotes === "string" ? { capacityNotes: profile.fields.capacityNotes } : {}),
          },
          documents: profile.documents.map((doc) => ({ id: doc.id, kind: doc.kind, reviewStatus: doc.reviewStatus, createdAt: doc.createdAt })),
        }
      : null,
    categories: categories.map((category) => ({
      slug: category.slug,
      name: category.name,
      subtypes: category.subtypes.map((subtype) => ({ slug: subtype.slug, name: subtype.name })),
    })),
    cities: cities.map((city) => ({ slug: city.slug, name: city.name })),
  };
}

export async function getVendorVerification(): Promise<VendorVerification> {
  const profile = await api<{
    id: string;
    businessName: string;
    verificationStatus: string;
    trustTier: VendorVerification["trustTier"];
    documents: VendorVerification["documents"];
    verificationEvents: VendorVerification["events"];
  }>("/api/vendors/me/profile", { auth: "required" });
  return {
    id: profile.id,
    businessName: profile.businessName,
    verificationStatus: profile.verificationStatus,
    trustTier: profile.trustTier,
    documents: profile.documents.map((doc) => ({ id: doc.id, kind: doc.kind, reviewStatus: doc.reviewStatus, createdAt: doc.createdAt })),
    events: profile.verificationEvents.map((event) => ({
      id: event.id,
      toStatus: event.toStatus,
      reasonText: event.reasonText,
      createdAt: event.createdAt,
    })),
  };
}

export const getVendorAvailability = (vendorId: string) =>
  api<Array<{ id: string; kind: string; startAt: string; endAt: string; createdAt?: string }>>(
    `/api/vendors/${encodeURIComponent(vendorId)}/availability`,
    { auth: "required" },
  );

export async function getVendorNotifications(): Promise<VendorNotification[]> {
  const response = await api<unknown>("/api/notifications", { auth: "required", query: { pageSize: 50 } });
  let entries: unknown[];
  if (Array.isArray(response)) {
    entries = response;
  } else if (response && typeof response === "object") {
    const body = response as Record<string, unknown>;
    const rows = body.data ?? body.notifications ?? body.items;
    if (!Array.isArray(rows)) throw new Error("Notification response has an invalid shape.");
    entries = rows;
  } else {
    throw new Error("Notification response has an invalid shape.");
  }
  return entries.map((entry) => {
    if (!entry || typeof entry !== "object") throw new Error("Invalid notification response.");
    const notification = entry as Record<string, unknown>;
    const payload = notification.payload && typeof notification.payload === "object" ? notification.payload as Record<string, unknown> : {};
    const type = typeof notification.type === "string" ? notification.type : "notification";
    const id = typeof notification.id === "string" ? notification.id : "";
    if (!id) throw new Error("Notification response is missing an id.");
    const bookingId = typeof payload.bookingId === "string" ? payload.bookingId : "";
    const requestId = typeof payload.itemId === "string" ? payload.itemId : "";
    const message = type.replace(/[._]/g, " ");
    const createdAt = typeof notification.createdAt === "string" ? notification.createdAt : "";
    if (!createdAt || Number.isNaN(Date.parse(createdAt))) throw new Error("Notification response is missing its timestamp.");
    return {
      id,
      unread: !notification.readAt,
      createdAt,
      title: message.charAt(0).toUpperCase() + message.slice(1),
      body: "",
      href: type.startsWith("vendor_request.")
        ? requestId ? `/partner/requests/${requestId}` : "/partner/requests"
        : bookingId ? `/partner/bookings/${bookingId}` : "/partner",
    };
  });
}

export async function getVendorSubscriptionPlans(): Promise<VendorSubscriptionPlan[]> {
  const plans = await api<Array<{ id: string; name: string; priceAmount: string; entitlements: unknown }>>(
    "/api/config/subscription-plans",
    { auth: "none", revalidate: 300 },
  );
  return plans
    .map((plan) => {
      const entitlements = plan.entitlements && typeof plan.entitlements === "object"
        ? plan.entitlements as Record<string, unknown>
        : {};
      const features = Array.isArray(entitlements.features)
        ? entitlements.features.filter((feature): feature is string => typeof feature === "string")
        : [
            "Marketplace listing",
            ...(typeof entitlements.maxPackages === "number" ? [`Up to ${entitlements.maxPackages} packages`] : []),
            ...(entitlements.featured === true ? ["Featured placement"] : []),
          ];
      return {
        id: plan.id,
        name: plan.name,
        price: `PKR ${Math.round(Number(plan.priceAmount) / 100).toLocaleString("en-PK")}${Number(plan.priceAmount) > 0 ? " / month" : ""}`,
        features,
      };
    })
    .sort((a, b) => Number(a.price.replace(/[^\d]/g, "")) - Number(b.price.replace(/[^\d]/g, "")));
}

const pktDay = (at: string | Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(at));

export async function getVendorCalendar() {
  const [profile, bookings] = await Promise.all([getVendorProfile(), getManagedVendorBookings()]);
  const availability = await getVendorAvailability(profile.id);
  const previousDay = (date: string) => pktDay(new Date(new Date(date).getTime() - 1));
  const range = (id: string, startAt: string, endAt: string, label: string) => ({
    id,
    from: pktDay(startAt),
    to: previousDay(endAt),
    label,
  });
  const now = new Date();
  const [year, month] = pktDay(now).split("-").map(Number);
  return {
    vendorId: profile.id,
    start: { year: year!, month: month! - 1 },
    blocked: availability
      .filter((entry) => entry.kind === "blackout")
      .map((entry) => range(entry.id, entry.startAt, entry.endAt, "Unavailable")),
    booked: bookings
      .filter((booking) => ["accepted", "paid", "completed"].includes(booking.status))
      .map((booking) => range(booking.id, booking.startsAt, booking.endsAt, "Mehflix booking")),
  };
}

export async function getVendorDashboard() {
  const profile = await getVendorProfile();
  const [requests, bookings, availability] = await Promise.all([
    getManagedVendorRequests("pending"),
    getManagedVendorBookings(),
    getVendorAvailability(profile.id),
  ]);
  const now = new Date();
  const upcoming = bookings
    .filter((booking) => ["accepted", "paid"].includes(booking.status) && new Date(booking.startsAt) >= now)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const updatedRecently = availability.some((entry) => {
    if (!entry.createdAt) return false;
    const created = new Date(entry.createdAt).getTime();
    return Number.isFinite(created) && now.getTime() - created <= 30 * 24 * 60 * 60 * 1000;
  });
  return {
    profile,
    newRequests: requests.length,
    upcomingBookings: upcoming.length,
    nextBooking: upcoming[0] ?? null,
    checklist: {
      photos: profile.media.length > 0,
      pricedPackages: profile.packages.some((pkg) => pkg.priceAmount !== null),
      calendarUpdated: updatedRecently,
      verified: profile.verificationStatus === "approved",
    },
  };
}
