/**
 * Partner (vendor) workspace data: the vendor's own profile, bookings, availability,
 * earnings, notifications and plans. Adapters map API JSON into the shapes the
 * partner screens already render (`lib/mock-partner.ts`), so the UI survives API changes.
 *
 * Server-only (imports the API client, which reads the session cookie).
 */
import type { Tier } from "@/components/ui";
import { pkr } from "@/lib/cn";
import {
  bookingById,
  demoCalendar,
  demoMedia,
  demoPackages,
  earnings as demoEarnings,
  earningsMonths,
  partner,
  partnerMonths,
  partnerNotifications,
  partnerStats,
  plans as demoPlans,
  verificationDocs,
  type BookingStatus,
  type DayRange,
  type PartnerBooking,
  type PartnerMedia,
  type PartnerPackage,
  type VerificationStatus,
} from "@/lib/mock-partner";
import { api, ApiError } from "./client";
import { listOf, load, pick, rupees, type Loaded } from "./load";
import { getCities } from "./marketplace";

type Raw = Record<string, unknown>;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const TZ = "Asia/Karachi";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** API records use UUIDs; demo records use readable ids like "MF-204". */
export const isApiId = (id: string) => UUID.test(id);

/** Calendar day in Pakistan time, "YYYY-MM-DD". */
export function karachiDay(at: string | Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(at));
}

const fmt = (at: string | Date, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: TZ, ...opts }).format(new Date(at));

/** "18 February" */
const dayMonth = (at: string | Date) => fmt(at, { day: "numeric", month: "long" });

const shortRef = (id: string) => (isApiId(id) ? id.slice(0, 8).toUpperCase() : id);

function validDate(v: unknown): string | undefined {
  if (typeof v !== "string" && !(v instanceof Date)) return undefined;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

/** The last `n` calendar months (Pakistan time), oldest first, as "YYYY-MM" keys with short labels. */
function lastMonths(n: number): { key: string; label: string; long: string; year: number }[] {
  const [y, m] = karachiDay(new Date()).split("-").map(Number) as [number, number];
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (n - 1 - i), 15));
    return {
      key: d.toISOString().slice(0, 7),
      label: d.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" }),
      long: d.toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" }),
      year: d.getUTCFullYear(),
    };
  });
}

const MEDIA_BASE = (
  process.env.MEHFLIX_MEDIA_BASE_URL ??
  `${process.env.MEHFLIX_SUPABASE_URL ?? "http://127.0.0.1:54321"}/storage/v1/object/public/vendor-media`
).replace(/\/$/, "");

const mediaUrl = (path: string) => (/^https?:\/\//.test(path) ? path : `${MEDIA_BASE}/${path.replace(/^\//, "")}`);

/* ------------------------------------------------------------------ */
/* Profile                                                             */
/* ------------------------------------------------------------------ */

export type PartnerDocument = {
  id: string;
  kind: string;
  label: string;
  reviewStatus: "pending" | "approved" | "rejected" | "needs_more_info" | string;
  uploadedAt?: string;
};

export type VerificationEventView = { id: string; to: string; reasonText?: string; at: string };

export type PartnerProfile = {
  id: string;
  slug: string;
  name: string;
  city: string;
  citySlug: string;
  category: string;
  /** API (snake_case) category slug. */
  categorySlug: string;
  subtype: string;
  subtypeSlug: string;
  phone: string;
  description: string;
  addressLine: string;
  fields: Record<string, unknown>;
  tier: Tier;
  /** Raw API verification status (draft, submitted, under_review, …). */
  verificationStatus: string;
  verification: VerificationStatus;
  verificationEvents: VerificationEventView[];
  documents: PartnerDocument[];
  packages: PartnerPackage[];
  media: PartnerMedia[];
  suspended: boolean;
};

export const DOC_LABELS: Record<string, string> = {
  id: "Government ID",
  business_reg: "Registration",
  utility_bill: "Proof of address",
  photos: "Work photos",
  link: "Link",
  other: "Other document",
};

const VERIFICATION_UI: Record<string, VerificationStatus> = {
  draft: "draft",
  submitted: "submitted",
  under_review: "review",
  approved: "approved",
  rejected: "rejected",
  needs_more_info: "more-info",
};

export const verificationLabel: Record<VerificationStatus, string> = {
  draft: "Draft · not submitted",
  submitted: "Submitted for verification",
  review: "Under review",
  approved: "Verified",
  rejected: "Action required",
  "more-info": "Action required",
};

const TIERS: Tier[] = ["listed", "verified", "trusted"];

function toPackage(p: Raw): PartnerPackage {
  const mode = pick<string>(p, "pricingMode") === "quote" ? "quote" : "fixed";
  const maxGuests = Number(pick(p, "maxGuests", "capacity") ?? 0);
  return {
    id: pick<string>(p, "id") ?? "",
    name: pick<string>(p, "name") ?? "Package",
    description: pick<string>(p, "description") ?? "",
    pricingMode: mode,
    price: rupees(pick(p, "priceAmount", "price")),
    maxGuests: maxGuests > 0 ? maxGuests : undefined,
  };
}

export function toPartnerProfile(v: Raw): PartnerProfile {
  const id = pick<string>(v, "id");
  const name = pick<string>(v, "businessName", "name");
  if (!id || !name) throw new Error("Vendor profile is missing id or name");
  const status = pick<string>(v, "verificationStatus", "status") ?? "draft";
  const tier = pick<string>(v, "trustTier", "tier");
  const fields = pick<Record<string, unknown>>(v, "fields");

  return {
    id,
    slug: pick<string>(v, "slug") ?? id,
    name,
    city: pick<string>(v, "city.name") ?? "",
    citySlug: pick<string>(v, "city.slug") ?? "",
    category: pick<string>(v, "category.name") ?? "Vendor",
    categorySlug: pick<string>(v, "category.slug") ?? "",
    subtype: pick<string>(v, "subtype.name") ?? "",
    subtypeSlug: pick<string>(v, "subtype.slug") ?? "",
    phone: pick<string>(v, "phone") ?? "",
    description: pick<string>(v, "description") ?? "",
    addressLine: pick<string>(v, "addressLine") ?? "",
    fields: fields && typeof fields === "object" && !Array.isArray(fields) ? fields : {},
    tier: TIERS.includes(tier as Tier) ? (tier as Tier) : "listed",
    verificationStatus: status,
    verification: VERIFICATION_UI[status] ?? "review",
    verificationEvents: (pick<Raw[]>(v, "verificationEvents") ?? []).map((e) => ({
      id: pick<string>(e, "id") ?? "",
      to: pick<string>(e, "toStatus", "status") ?? "",
      reasonText: pick<string>(e, "reasonText", "reason") ?? pick<string>(e, "reasonCode"),
      at: validDate(pick(e, "createdAt")) ?? "",
    })),
    documents: (pick<Raw[]>(v, "documents") ?? []).map((d) => {
      const kind = pick<string>(d, "kind") ?? "other";
      return {
        id: pick<string>(d, "id") ?? "",
        kind,
        label: DOC_LABELS[kind] ?? kind,
        reviewStatus: pick<string>(d, "reviewStatus") ?? "pending",
        uploadedAt: validDate(pick(d, "createdAt")),
      };
    }),
    packages: (pick<Raw[]>(v, "packages") ?? []).map(toPackage),
    media: (pick<Raw[]>(v, "media") ?? [])
      .filter((m) => pick<string>(m, "storagePath", "url"))
      .map((m) => {
        const kind = pick<string>(m, "kind");
        return {
          id: pick<string>(m, "id") ?? "",
          url: mediaUrl(pick<string>(m, "url", "storagePath")!),
          kind: kind === "cover" || kind === "video" ? kind : "gallery",
          caption: pick<string>(m, "caption"),
        };
      }),
    suspended: Boolean(pick(v, "suspendedAt")),
  };
}

export function demoProfile(): PartnerProfile {
  return {
    id: "demo-vendor",
    slug: "sonic-craft-pk",
    name: partner.name,
    city: partner.city,
    citySlug: "lahore",
    category: partner.category,
    categorySlug: "sound_lights",
    subtype: partner.subtype,
    subtypeSlug: "pa_system",
    phone: partner.phone,
    description: partner.description,
    addressLine: "",
    fields: { serviceCities: partner.cities, serviceRadius: partner.radius, capacityNotes: `PA capacity: 800 indoors / 1,200 outdoors\n${partner.crew}` },
    tier: "listed",
    verificationStatus: "under_review",
    verification: "review",
    verificationEvents: [],
    documents: verificationDocs
      .filter((d) => d.file)
      .map((d, i) => ({ id: `doc-${i}`, kind: i === 0 ? "id" : "business_reg", label: d.label, reviewStatus: "pending" })),
    packages: demoPackages,
    media: demoMedia,
    suspended: false,
  };
}

/** The signed-in vendor's own profile. Null when the user has no vendor profile yet (API 404). */
export async function getMyVendor(): Promise<PartnerProfile | null> {
  try {
    const res = await api<unknown>("/api/vendors/me/profile", { auth: "required" });
    return toPartnerProfile((pick<Raw>(res, "data", "vendor") ?? res) as Raw);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

/* ------------------------------------------------------------------ */
/* Onboarding options                                                  */
/* ------------------------------------------------------------------ */

export type CategoryOption = { slug: string; name: string; subtypes: { slug: string; name: string }[] };
export type CityOption = { slug: string; name: string };

export async function getCategoryOptions(): Promise<CategoryOption[]> {
  const res = await api<unknown>("/api/config/categories", { auth: "none", revalidate: 300 });
  return listOf<Raw>(res).map((c) => {
    const slug = pick<string>(c, "slug");
    if (!slug) throw new Error("Category without slug");
    return {
      slug,
      name: pick<string>(c, "name") ?? slug,
      subtypes: (pick<Raw[]>(c, "subtypes") ?? []).map((s) => ({
        slug: pick<string>(s, "slug") ?? "",
        name: pick<string>(s, "name") ?? "",
      })),
    };
  });
}

export const demoCategoryOptions: CategoryOption[] = [
  {
    slug: "sound_lights",
    name: "Sound & lights",
    subtypes: [
      { slug: "pa_system", name: "Live production" },
      { slug: "dj", name: "DJ and party sound" },
      { slug: "conference", name: "Conference AV" },
    ],
  },
  { slug: "venues", name: "Venue", subtypes: [] },
  { slug: "stage_decor", name: "Stage & decor", subtypes: [] },
  { slug: "catering", name: "Catering", subtypes: [] },
];
export const demoCityOptions: CityOption[] = ["Lahore", "Islamabad", "Rawalpindi", "Karachi"].map((n) => ({ slug: n.toLowerCase(), name: n }));

export async function getOnboardingOptions(): Promise<{ categories: CategoryOption[]; cities: CityOption[] }> {
  const [categories, cities] = await Promise.all([getCategoryOptions(), getCities()]);
  return { categories, cities: cities.map((c) => ({ slug: c.slug, name: c.name })) };
}

/* ------------------------------------------------------------------ */
/* Bookings                                                            */
/* ------------------------------------------------------------------ */

const BOOKING_STATUSES: BookingStatus[] = ["requested", "accepted", "paid", "completed", "cancelled", "rejected", "expired"];

/** Booking statuses that occupy the vendor's calendar / count as won work. */
export const CONFIRMED: BookingStatus[] = ["accepted", "paid", "completed"];

export type LiveBooking = PartnerBooking & {
  endIsoDate: string;
  createdIso: string;
  /** Succeeded payments (rupees), by Pakistan calendar day. */
  paid: { amount: number; day: string }[];
};

export function toPartnerBooking(b: Raw): LiveBooking {
  const id = pick<string>(b, "id");
  if (!id) throw new Error("Booking without id");
  const raw = pick<string>(b, "status") ?? "requested";
  const status = BOOKING_STATUSES.includes(raw as BookingStatus) ? (raw as BookingStatus) : "requested";
  const startAt = validDate(pick(b, "startAt", "eventSession.startsAt"));
  const endAt = validDate(pick(b, "endAt", "eventSession.endsAt"));
  const paid = (pick<Raw[]>(b, "payments") ?? [])
    .filter((p) => pick(p, "status") === "succeeded" && pick(p, "kind") !== "refund")
    .map((p) => ({ amount: rupees(pick(p, "amount")), day: karachiDay(validDate(pick(p, "createdAt")) ?? new Date()) }));
  const startDay = startAt ? karachiDay(startAt) : "";
  // endAt is exclusive (e.g. midnight): step back a millisecond to get the last occupied day.
  const endDay = endAt ? karachiDay(new Date(new Date(endAt).getTime() - 1)) : startDay;

  return {
    id,
    event: pick<string>(b, "eventSession.name", "event.title", "title", "package.name") ?? "Event booking",
    date: startAt ? dayMonth(startAt) : "Date to be confirmed",
    isoDate: startDay,
    endIsoDate: endDay < startDay ? startDay : endDay,
    city: pick<string>(b, "eventSession.city.name", "city.name", "event.city.name", "vendor.city") ?? "",
    venue: pick<string>(b, "eventSession.venueText", "venue", "venueText") ?? "",
    total: rupees(pick(b, "agreedAmount", "quote.subtotalAmount")),
    advance: paid.reduce((n, p) => n + p.amount, 0),
    status,
    client: pick<string>(b, "customer.displayName", "customer.name"),
    company: pick<string>(b, "customer.company.name", "company.name"),
    mobile: pick<string>(b, "customer.phone", "contact.phone"),
    createdIso: karachiDay(validDate(pick(b, "createdAt")) ?? startAt ?? new Date()),
    paid,
  };
}

export async function getVendorBookings(): Promise<LiveBooking[]> {
  const res = await api<unknown>("/api/bookings", { auth: "required", query: { role: "vendor" } });
  return listOf<Raw>(res).map(toPartnerBooking);
}

export async function getVendorBooking(id: string): Promise<LiveBooking> {
  const res = await api<unknown>(`/api/bookings/${encodeURIComponent(id)}`, { auth: "required" });
  return toPartnerBooking((pick<Raw>(res, "data", "booking") ?? res) as Raw);
}

const MISSING = Symbol("missing");

/**
 * Load one record by id for a dynamic route. API ids go to the API; when the API answers 404/400
 * (or the id is a demo id) the demo record with that id is shown. Null → the page should 404.
 */
export async function loadById<T>(id: string, fetchById: (id: string) => Promise<T>, demoById: (id: string) => T | undefined): Promise<Loaded<T> | null> {
  const loaded = await load<T | typeof MISSING>(
    async () => {
      try {
        return await fetchById(id);
      } catch (err) {
        if (err instanceof ApiError && (err.status === 404 || err.status === 400)) return MISSING;
        throw err;
      }
    },
    () => demoById(id) ?? MISSING,
    { needsAuth: true },
  );
  if (loaded.data === MISSING) {
    const demo = demoById(id);
    return demo === undefined ? null : { data: demo, source: "demo", reason: "Not found in the API — showing demo data." };
  }
  return loaded as Loaded<T>;
}

export const loadBooking = (id: string) => loadById<PartnerBooking>(id, getVendorBooking, bookingById);

/* ------------------------------------------------------------------ */
/* Dashboard                                                           */
/* ------------------------------------------------------------------ */

export type DashboardView = {
  name: string;
  city: string;
  today: string;
  listing: string;
  plan: string;
  nextEvent?: { id: string; label: string };
  stats: { newRequests: number; pendingQuotes: number; upcomingEvents: number; avgResponse: string };
  months: { label: string; a: number; b: number }[];
};

export const demoDashboard = (): DashboardView => ({
  name: partner.name,
  city: partner.city,
  today: partner.today,
  listing: "Verified",
  plan: partner.plan,
  nextEvent: { id: "MF-204", label: "Brand Futures 2027 · 18 February" },
  stats: partnerStats,
  months: partnerMonths,
});

/** Null when the signed-in user has no vendor profile yet. */
export async function getDashboard(): Promise<DashboardView | null> {
  const profile = await getMyVendor();
  if (!profile) return null;
  const bookings = await getVendorBookings();
  const today = karachiDay(new Date());
  const upcoming = bookings
    .filter((b) => (b.status === "accepted" || b.status === "paid") && b.isoDate >= today)
    .sort((a, b) => a.isoDate.localeCompare(b.isoDate));
  const next = upcoming[0];
  const months = lastMonths(6).map((m) => {
    const made = bookings.filter((b) => b.createdIso.startsWith(m.key));
    return { label: m.label, a: made.length, b: made.filter((b) => CONFIRMED.includes(b.status)).length };
  });
  return {
    name: profile.name,
    city: profile.city,
    today: fmt(new Date(), { weekday: "long", day: "numeric", month: "long", year: "numeric" }).replace(/^(\w+) /, "$1, "),
    listing: verificationLabel[profile.verification],
    // No endpoint returns the vendor's subscription yet.
    plan: partner.plan,
    nextEvent: next ? { id: next.id, label: `${next.event} · ${next.date}` } : undefined,
    stats: {
      // Direct booking requests awaiting accept/decline (the API has no vendor quote-request inbox).
      newRequests: bookings.filter((b) => b.status === "requested").length,
      pendingQuotes: partnerStats.pendingQuotes, // no endpoint
      upcomingEvents: upcoming.length,
      avgResponse: partnerStats.avgResponse, // no endpoint
    },
    months,
  };
}

/* ------------------------------------------------------------------ */
/* Earnings                                                            */
/* ------------------------------------------------------------------ */

export type EarningsView = {
  period: string;
  booked: number;
  advancesPaid: number;
  outstanding: number;
  paidAdvances: number;
  months: { label: string; a: number; b: number }[];
};

export const demoEarningsView = (): EarningsView => ({ ...demoEarnings, months: earningsMonths });

export async function getEarnings(): Promise<EarningsView> {
  const [res, bookings] = await Promise.all([
    api<unknown>("/api/vendors/me/earnings", { auth: "required" }),
    getVendorBookings(),
  ]);
  const e = (pick<Raw>(res, "data") ?? res) as Raw;
  if (pick(e, "netPaid", "grossPaid") === undefined) throw new Error("Earnings response without totals");
  const won = bookings.filter((b) => CONFIRMED.includes(b.status));
  const booked = won.reduce((n, b) => n + b.total, 0);
  const advancesPaid = rupees(pick(e, "netPaid", "grossPaid"));
  const months = lastMonths(6);
  const first = months[0]!;
  const last = months[months.length - 1]!;
  return {
    period: first.year === last.year ? `${first.long}–${last.long} ${last.year}` : `${first.long} ${first.year}–${last.long} ${last.year}`,
    booked,
    advancesPaid,
    outstanding: Math.max(0, booked - advancesPaid),
    paidAdvances: Number(pick(e, "paymentCount") ?? 0),
    months: months.map((m) => ({
      label: m.label,
      a: Math.round(won.filter((b) => b.isoDate.startsWith(m.key)).reduce((n, b) => n + b.total, 0) / 1000),
      b: Math.round(bookings.flatMap((b) => b.paid).filter((p) => p.day.startsWith(m.key)).reduce((n, p) => n + p.amount, 0) / 1000),
    })),
  };
}

/* ------------------------------------------------------------------ */
/* Calendar                                                            */
/* ------------------------------------------------------------------ */

export type CalendarView = {
  vendorId?: string;
  start: { year: number; month: number };
  booked: DayRange[];
  blocked: DayRange[];
};

export const demoCalendarView = (): CalendarView => ({ ...demoCalendar });

export function toBlock(a: Raw): DayRange | null {
  const id = pick<string>(a, "id");
  const start = validDate(pick(a, "startAt"));
  const end = validDate(pick(a, "endAt"));
  if (!id || !start || !end || pick(a, "kind") === "available") return null;
  const from = karachiDay(start);
  const to = karachiDay(new Date(new Date(end).getTime() - 1));
  return { id, from, to: to < from ? from : to, label: pick<string>(a, "note") ?? "Unavailable" };
}

export async function getCalendar(): Promise<CalendarView | null> {
  const profile = await getMyVendor();
  if (!profile) return null;
  const [availability, bookings] = await Promise.all([
    api<unknown>(`/api/vendors/${profile.id}/availability`, { auth: "required" }),
    getVendorBookings(),
  ]);
  const [y, m] = karachiDay(new Date()).split("-").map(Number) as [number, number];
  return {
    vendorId: profile.id,
    start: { year: y, month: m - 1 },
    booked: bookings
      .filter((b) => CONFIRMED.includes(b.status) && b.isoDate)
      .map((b) => ({ id: b.id, from: b.isoDate, to: b.endIsoDate, label: b.event })),
    blocked: listOf<Raw>(availability).map(toBlock).filter((b): b is DayRange => b !== null),
  };
}

/* ------------------------------------------------------------------ */
/* Notifications                                                       */
/* ------------------------------------------------------------------ */

export type PartnerNotification = { id: string; unread: boolean; time: string; title: string; body: string; href: string };

function describe(type: string, p: Raw): { title: string; body: string; href: string } {
  const bookingId = pick<string>(p, "bookingId");
  const bookingHref = bookingId ? `/partner/bookings/${bookingId}` : "/partner/bookings";
  const ref = bookingId ? ` · Booking #${shortRef(bookingId)}` : "";
  const reason = pick<string>(p, "reasonText", "reasonCode");
  switch (type) {
    case "booking.new_request":
      return { title: `New booking request${ref}`, body: "A client asked to book you. Accept or decline the request.", href: bookingHref };
    case "booking.paid":
      return { title: `Advance paid${ref}`, body: "The client paid the protected advance.", href: bookingHref };
    case "booking.cancelled":
      return { title: `Booking cancelled${ref}`, body: reason ?? "The client cancelled this booking.", href: bookingHref };
    case "quote_request.received":
      return { title: "New quote request", body: "A client asked you for a quote.", href: "/partner/requests" };
    case "vendor.created":
      return { title: "Listing draft created", body: "Add verification files and submit your application.", href: "/partner/onboarding" };
    case "vendor.submitted":
      return { title: "Verification · Submitted", body: "We received your application. Most reviews finish within two working days.", href: "/partner/verification" };
    case "vendor.start_review":
      return { title: "Verification · Under review", body: "We’re checking your documents.", href: "/partner/verification" };
    case "vendor.approve":
      return { title: "Verification · Approved", body: "Your business is verified and your listing is live.", href: "/partner/verification" };
    case "vendor.reject":
      return { title: "Verification · Action required", body: reason ?? "Your application was not approved. See what to fix.", href: "/partner/verification" };
    case "vendor.needs_more_info":
      return { title: "Verification · Needs more info", body: reason ?? "We need more information to verify your business.", href: "/partner/verification" };
    case "vendor.suspended":
      return { title: "Listing suspended", body: "Your listing is hidden from the marketplace. Contact support.", href: "/partner/verification" };
    case "vendor.unsuspended":
      return { title: "Listing restored", body: "Your listing is visible in the marketplace again.", href: "/partner/listing" };
    case "review.submitted":
      return { title: "New review", body: "A client reviewed your work.", href: "/partner" };
    case "message.received":
      return { title: "New message", body: "A client sent you a message.", href: "/partner" };
    case "dispute.opened":
      return { title: `Dispute opened${ref}`, body: "A client opened a dispute on this booking.", href: bookingHref };
    case "dispute.updated":
      return { title: `Dispute updated${ref}`, body: `Status: ${pick<string>(p, "status") ?? "updated"}.`, href: bookingHref };
  }
  if (type.startsWith("booking.")) {
    const what = type.slice(8).replace(/_/g, " ");
    return { title: `Booking ${what}${ref}`, body: `This booking is now ${what}.`, href: bookingHref };
  }
  const words = type.replace(/[._]/g, " ");
  return { title: words.charAt(0).toUpperCase() + words.slice(1), body: "", href: "/partner" };
}

function relativeTime(iso: string): string {
  const day = karachiDay(iso);
  const today = karachiDay(new Date());
  if (day === today) return fmt(iso, { hour: "2-digit", minute: "2-digit", hour12: false });
  const diff = Math.round((Date.parse(today) - Date.parse(day)) / 86_400_000);
  if (diff === 1) return "Yesterday";
  if (diff > 1 && diff < 7) return fmt(iso, { weekday: "short" });
  return fmt(iso, { day: "numeric", month: "short" });
}

export async function getNotifications(): Promise<PartnerNotification[]> {
  const res = await api<unknown>("/api/notifications", { auth: "required", query: { pageSize: 50 } });
  return listOf<Raw>(res).map((n) => {
    const id = pick<string>(n, "id");
    if (!id) throw new Error("Notification without id");
    const created = validDate(pick(n, "createdAt")) ?? new Date().toISOString();
    const payload = pick<Raw>(n, "payload") ?? {};
    return { id, unread: !pick(n, "readAt"), time: relativeTime(created), ...describe(pick<string>(n, "type") ?? "", payload) };
  });
}

export const demoNotifications = (): PartnerNotification[] => partnerNotifications;

/* ------------------------------------------------------------------ */
/* Subscription plans                                                  */
/* ------------------------------------------------------------------ */

export type PlanView = (typeof demoPlans)[number];

function planFeatures(ent: unknown): string[] {
  if (!ent || typeof ent !== "object") return [];
  const e = ent as Raw;
  if (Array.isArray(e.features)) return e.features.filter((f): f is string => typeof f === "string");
  const out: string[] = ["Marketplace listing"];
  const max = Number(e.maxPackages);
  if (Number.isFinite(max) && max > 0) out.push(`Up to ${max} packages`);
  if (e.featured === true) out.push("Featured placement");
  return out;
}

export async function getPlans(): Promise<PlanView[]> {
  const res = await api<unknown>("/api/config/subscription-plans", { auth: "none", revalidate: 300 });
  const list = listOf<Raw>(res)
    .map((p) => ({ p, price: rupees(pick(p, "priceAmount", "price")) }))
    .sort((a, b) => a.price - b.price);
  if (list.length === 0) throw new Error("No subscription plans");
  return list.map(({ p, price }, i) => {
    const name = pick<string>(p, "name") ?? "Plan";
    // No endpoint returns the vendor's current subscription; the free plan is the default for every vendor.
    const current = price === 0;
    return {
      id: pick<string>(p, "code", "id") ?? name,
      name,
      price: price === 0 ? "PKR 0" : `${pkr(price)} / month`,
      features: planFeatures(pick(p, "entitlements")),
      cta: current ? "Current plan" : `Upgrade to ${name}`,
      current,
      dark: i === 1,
    };
  });
}

export const demoPlansView = (): PlanView[] => demoPlans;

/* ------------------------------------------------------------------ */
/* Requests (no API inbox yet)                                         */
/* ------------------------------------------------------------------ */

/** The API has no endpoint that lists quote requests / inquiries for a vendor, so requests stay on demo data. */
export function requestsLoaded<T>(data: T): Loaded<T> {
  return { data, source: "demo", reason: "The API has no vendor request inbox yet — showing demo data." };
}
