import { formatPaisa, publicVendorQuerySchema, type PriceDisplay } from "@mehflix/shared";
import { api } from "./api";

export type City = { slug: string; name: string };
export type Category = { slug: string; name: string };
export type EventType = {
  code: string;
  name: string;
  defaultSessions: { name: string; start: string; end: string }[];
  suggestedCategories: string[];
};

export type VendorPackage = {
  id: string;
  name: string;
  description: string | null;
  pricingMode: PriceDisplay["mode"];
  priceAmount: string | null;
  priceMaxAmount: string | null;
  priceUnit: string | null;
  capacity: number | null;
  minGuests: number | null;
  maxGuests: number | null;
};

export type PublicVendor = {
  id: string;
  slug: string;
  businessName: string;
  description: string | null;
  ratingAvg: number;
  ratingCount: number;
  trustTier: string;
  city: { slug: string; name: string };
  category: { slug: string; name: string };
  priceDisplay: PriceDisplay | null;
  packages: VendorPackage[];
  media: { id: string; storagePath: string; kind: string; caption: string | null }[];
  fields?: Record<string, unknown>;
};

export type VendorSearch = {
  category?: string;
  city?: string;
  eventType?: string;
  date?: string;
  guests?: number;
  budgetMinMinor?: number;
  budgetMaxMinor?: number;
  minRating?: number;
  q?: string;
  sort?: "recommended" | "rating" | "newest";
  page?: number;
  pageSize?: number;
};

function list<T>(response: T[] | { data?: T[] }): T[] {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response.data)) return response.data;
  throw new Error("The API returned an invalid list.");
}

export async function getCities(): Promise<City[]> {
  return list(await api<City[] | { data?: City[] }>("/api/config/cities"));
}

export async function getCategories(): Promise<Category[]> {
  return list(await api<Category[] | { data?: Category[] }>("/api/config/categories"));
}

export async function getEventTypes(): Promise<EventType[]> {
  const raw = list(await api<Record<string, unknown>[] | { data?: Record<string, unknown>[] }>("/api/config/event-types"));
  return raw.map((entry) => {
    const metadata = typeof entry.metadata === "object" && entry.metadata !== null
      ? entry.metadata as Record<string, unknown>
      : {};
    const suggestions = Array.isArray(entry.categorySuggestions) ? entry.categorySuggestions : [];
    return {
      code: String(entry.code ?? ""),
      name: String(entry.name ?? entry.code ?? "Event"),
      defaultSessions: Array.isArray(metadata.defaultSessions)
        ? metadata.defaultSessions.filter((session): session is { name: string; start: string; end: string } =>
          typeof session === "object" && session !== null &&
          typeof (session as { name?: unknown }).name === "string" &&
          typeof (session as { start?: unknown }).start === "string" &&
          typeof (session as { end?: unknown }).end === "string",
        )
        : [],
      suggestedCategories: suggestions.flatMap((suggestion) => {
        if (typeof suggestion !== "object" || suggestion === null) return [];
        const category = (suggestion as { category?: { slug?: unknown } }).category;
        return typeof category?.slug === "string" ? [category.slug] : [];
      }),
    };
  }).filter((eventType) => eventType.code);
}

export async function searchVendors(filters: VendorSearch) {
  const parsed = publicVendorQuerySchema.safeParse(filters);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Check your search filters.");
  }
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(parsed.data)) {
    if (value !== undefined) params.set(key, Array.isArray(value) ? value.join(",") : String(value));
  }
  return api<{ total: number; page: number; pageSize: number; data: PublicVendor[] }>(
    `/api/vendors?${params.toString()}`,
  );
}

export async function getVendor(slug: string): Promise<PublicVendor> {
  return api<PublicVendor>(`/api/vendors/${encodeURIComponent(slug)}`);
}

export async function getVendorCalendar(slug: string, month: string): Promise<{ month: string; timezone: string; busyDays: string[] }> {
  const params = new URLSearchParams({ month });
  return api(`/api/vendors/${encodeURIComponent(slug)}/calendar?${params.toString()}`);
}

export type VendorReview = {
  id: string;
  rating: number;
  text: string | null;
  createdAt: string;
  authorName: string | null;
};

export async function getVendorReviews(vendorId: string): Promise<VendorReview[]> {
  const response = await api<{ data: VendorReview[] }>(
    `/api/reviews/vendor/${encodeURIComponent(vendorId)}?page=1&pageSize=50`,
  );
  return response.data;
}

export function publicMediaUrl(storagePath: string): string {
  const configured = process.env.EXPO_PUBLIC_MEDIA_BASE_URL;
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const base = (configured ?? `${supabaseUrl ?? "http://localhost:54321"}/storage/v1/object/public/vendor-media`).replace(/\/$/, "");
  const path = storagePath.replace(/^\/+/, "").split("/").map(encodeURIComponent).join("/");
  return /^https?:\/\//i.test(storagePath) ? storagePath : `${base}/${path}`;
}

export function formatPaisaAsRupees(minor: number): string {
  return formatPaisa(minor);
}
