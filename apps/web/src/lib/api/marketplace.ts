/**
 * Public marketplace data: categories, cities, vendor search and vendor detail.
 * Adapters turn API JSON into the UI's existing `Vendor` shape, so pages don't change when the API does.
 */
import type { Tier } from "@/components/ui";
import type { Vendor } from "@/lib/types/vendor";
import { api, ApiError } from "./client";
import { listOf, pick, rupees } from "./load";

/* ------------------------------------------------------------------ */
/* Slugs: the UI keeps readable URLs; the API uses snake_case slugs.   */
/* ------------------------------------------------------------------ */

const UI_TO_API: Record<string, string> = {
  "sound-and-lights": "sound_lights",
  "stage-and-decor": "stage_decor",
};
const API_TO_UI = Object.fromEntries(Object.entries(UI_TO_API).map(([ui, a]) => [a, ui]));

export const toApiCategory = (ui: string) => UI_TO_API[ui] ?? ui.replace(/-/g, "_");
export const toUiCategory = (apiSlug: string) => API_TO_UI[apiSlug] ?? apiSlug.replace(/_/g, "-");

/* ------------------------------------------------------------------ */
/* Images                                                              */
/* ------------------------------------------------------------------ */

const MEDIA_BASE = (
  process.env.MEHFLIX_MEDIA_BASE_URL ??
  `${process.env.MEHFLIX_SUPABASE_URL ?? "http://127.0.0.1:54321"}/storage/v1/object/public/vendor-media`
).replace(/\/$/, "");

const CATEGORY_IMAGES: Record<string, string[]> = {
  venues: ["/images/grand-atrium.jpg"],
  "sound-and-lights": ["/images/sound-crew.jpg", "/images/concert-lahore.jpg", "/images/sound-crew-wide.jpg"],
  "stage-and-decor": ["/images/concert-stage.jpg", "/images/concert-lahore.jpg"],
  catering: ["/images/grand-atrium.jpg"],
};
const ALL_IMAGES = ["/images/grand-atrium.jpg", "/images/concert-stage.jpg", "/images/sound-crew.jpg", "/images/concert-lahore.jpg", "/images/sound-crew-wide.jpg"];

function placeholderImages(categorySlug: string, seed: string): string[] {
  const pool = CATEGORY_IMAGES[categorySlug] ?? ALL_IMAGES;
  const start = [...seed].reduce((n, c) => n + c.charCodeAt(0), 0) % pool.length;
  return [...pool.slice(start), ...pool.slice(0, start), ...ALL_IMAGES.filter((i) => !pool.includes(i))];
}

function mediaUrl(path: string) {
  return /^https?:\/\//.test(path) ? path : `${MEDIA_BASE}/${path.replace(/^\//, "")}`;
}

/* ------------------------------------------------------------------ */
/* Adapters                                                            */
/* ------------------------------------------------------------------ */

type ApiVendor = Record<string, unknown>;
type ApiPackage = { name?: string; description?: string | null; priceAmount?: string | number | null; pricingMode?: string; capacity?: number | null; maxGuests?: number | null };

const TIERS: Tier[] = ["listed", "verified", "trusted"];

export function toUiVendor(v: ApiVendor): Vendor & { id: string; images: string[] } {
  const slug = pick<string>(v, "slug");
  const name = pick<string>(v, "businessName", "name");
  if (!slug || !name) throw new Error("Vendor is missing slug or name");

  const categorySlug = toUiCategory(pick<string>(v, "category.slug") ?? "other");
  const packages = (pick<ApiPackage[]>(v, "packages") ?? []).filter(Boolean);
  const prices = packages.map((p) => rupees(p.priceAmount)).filter((n) => n > 0);
  const maxGuests = Math.max(0, ...packages.map((p) => p.maxGuests ?? p.capacity ?? 0));
  const tier = pick<string>(v, "trustTier", "tier");

  const media = (pick<{ storagePath?: string; kind?: string }[]>(v, "media") ?? [])
    .filter((m) => m.storagePath && m.kind !== "video")
    .sort((a, b) => (a.kind === "cover" ? -1 : b.kind === "cover" ? 1 : 0))
    .map((m) => mediaUrl(m.storagePath!));
  // Real vendor photos only; cards fall back to a neutral category picture.
  const images = media;

  return {
    id: pick<string>(v, "id") ?? slug,
    slug,
    name,
    city: pick<string>(v, "city.name") ?? "Pakistan",
    category: pick<string>(v, "subtype.name", "category.name") ?? "Vendor",
    categorySlug,
    tier: TIERS.includes(tier as Tier) ? (tier as Tier) : "listed",
    rating: Number(pick(v, "ratingAvg", "rating") ?? 0),
    reviews: Number(pick(v, "ratingCount", "reviewCount") ?? 0),
    from: prices.length ? Math.min(...prices) : 0,
    image: images[0] ?? placeholderImages(categorySlug, slug)[0]!,
    images,
    capacity: maxGuests > 0 ? `Up to ${maxGuests.toLocaleString("en-PK")} guests` : undefined,
    blurb: pick<string>(v, "description") ?? "",
  };
}

export type VendorDetail = {
  gallery: string[];
  priceLabel: string;
  packages: { name: string; price: number; note: string }[];
  /** Null: the API has no public availability yet — show "ask the vendor". */
  availability: null | { month: string; days: { day: number; open: boolean; selected?: boolean }[] };
  reviews: { author: string; stars: number; text: string }[];
  whatsapp: string;
};

export function toVendorDetail(v: ApiVendor): { vendor: ReturnType<typeof toUiVendor>; detail: VendorDetail } {
  const vendor = toUiVendor(v);
  const packages = (pick<ApiPackage[]>(v, "packages") ?? []).map((p) => {
    const guests = p.maxGuests ?? p.capacity;
    const note = [p.description, guests ? `Up to ${guests} guests` : null, p.pricingMode === "quote" ? "Priced on request" : null]
      .filter(Boolean)
      .join(" · ");
    return { name: p.name ?? "Package", price: rupees(p.priceAmount), note };
  });
  const reviews = (pick<{ rating?: number; text?: string | null; author?: string; authorName?: string }[]>(v, "reviews") ?? [])
    .filter((r) => r.text)
    .map((r) => ({
      author: r.authorName ?? r.author ?? "Verified client",
      stars: Math.max(1, Math.min(5, Math.round(r.rating ?? 5))),
      text: r.text!,
    }));
  const phone = pick<string>(v, "phone");
  const message = encodeURIComponent(`Hi ${vendor.name}, I found you on MEHFLIX.`);
  return {
    vendor,
    detail: {
      gallery: vendor.images.slice(0, 4),
      priceLabel: vendor.categorySlug === "venues" ? "Venue hire from" : "Packages from",
      packages,
      availability: null,
      reviews,
      whatsapp: phone ? `https://wa.me/${phone.replace(/\D/g, "")}?text=${message}` : `https://wa.me/?text=${message}`,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Endpoints                                                           */
/* ------------------------------------------------------------------ */

export type ApiCategory = { slug: string; name: string; description: string | null; uiSlug: string };
export type ApiCity = { slug: string; name: string; isLaunchEnabled?: boolean };

export async function getCategories(): Promise<ApiCategory[]> {
  const res = await api<unknown>("/api/config/categories", { auth: "none", revalidate: 300 });
  return listOf<Record<string, unknown>>(res).map((c) => {
    const slug = pick<string>(c, "slug")!;
    return { slug, name: pick<string>(c, "name") ?? slug, description: pick<string>(c, "description") ?? null, uiSlug: toUiCategory(slug) };
  });
}

export async function getCities(): Promise<ApiCity[]> {
  const res = await api<unknown>("/api/config/cities", { auth: "none", revalidate: 300 });
  return listOf<Record<string, unknown>>(res).map((c) => ({
    slug: pick<string>(c, "slug")!,
    name: pick<string>(c, "name")!,
    isLaunchEnabled: pick<boolean>(c, "isLaunchEnabled"),
  }));
}

export type ApiEventType = { code: string; name: string; description: string | null };

export async function getEventTypes(): Promise<ApiEventType[]> {
  const res = await api<unknown>("/api/config/event-types", { auth: "none", revalidate: 300 });
  return listOf<Record<string, unknown>>(res).map((t) => {
    const code = pick<string>(t, "code") ?? pick<string>(t, "id")!;
    return { code, name: pick<string>(t, "name") ?? code, description: pick<string>(t, "description") ?? null };
  });
}

export type VendorSearch = {
  category?: string; // UI slug
  city?: string; // API city slug
  q?: string;
  minRating?: number;
  guests?: number;
  budgetMin?: number; // rupees
  budgetMax?: number; // rupees
  sort?: "recommended" | "rating" | "newest";
  page?: number;
  pageSize?: number;
};

export async function searchVendors(s: VendorSearch): Promise<{ items: ReturnType<typeof toUiVendor>[]; total: number; page: number; pageSize: number; pages: number }> {
  try {
    return await requestVendors(s, s.category ? toApiCategory(s.category) : undefined);
  } catch (err) {
    // Workaround: the API's query validator only accepts hyphenated slugs, but category slugs are snake_case
    // (e.g. "sound_lights"), so it rejects them with 400. Filter locally until the backend accepts them;
    // once it does, the request above succeeds and this branch never runs.
    const rejectedCategory =
      err instanceof ApiError &&
      err.status === 400 &&
      Boolean((err.details as { fieldErrors?: Record<string, unknown> } | undefined)?.fieldErrors?.category);
    if (!s.category || !rejectedCategory) throw err;
    const all = await requestVendors({ ...s, page: 1, pageSize: 100 }, undefined);
    const items = all.items.filter((v) => v.categorySlug === s.category);
    const pageSize = s.pageSize ?? 10;
    const page = s.page ?? 1;
    return {
      items: items.slice((page - 1) * pageSize, page * pageSize),
      total: items.length,
      page,
      pageSize,
      pages: Math.max(1, Math.ceil(items.length / pageSize)),
    };
  }
}

async function requestVendors(s: VendorSearch, apiCategory: string | undefined) {
  const res = await api<unknown>("/api/vendors", {
    auth: "none",
    revalidate: 30,
    query: {
      category: apiCategory,
      city: s.city,
      q: s.q,
      minRating: s.minRating,
      guests: s.guests,
      budgetMinMinor: s.budgetMin !== undefined ? s.budgetMin * 100 : undefined,
      budgetMaxMinor: s.budgetMax !== undefined && Number.isFinite(s.budgetMax) ? s.budgetMax * 100 : undefined,
      sort: s.sort,
      page: s.page,
      pageSize: s.pageSize,
    },
  });
  const items = listOf<ApiVendor>(res).map(toUiVendor);
  const total = Number(pick(res, "total", "meta.total", "pagination.total") ?? items.length);
  const page = Number(pick(res, "page", "meta.page", "pagination.page") ?? s.page ?? 1);
  const pageSize = Number(pick(res, "pageSize", "meta.pageSize", "pagination.pageSize") ?? s.pageSize ?? (items.length || 1));
  return { items, total, page, pageSize, pages: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function getVendor(slug: string) {
  const res = await api<unknown>(`/api/vendors/${encodeURIComponent(slug)}`, { auth: "none", revalidate: 30 });
  return toVendorDetail((pick<ApiVendor>(res, "data", "vendor") ?? res) as ApiVendor);
}
