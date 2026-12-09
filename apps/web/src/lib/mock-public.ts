/**
 * Extra demo data for the public marketplace (search, browse, vendor detail).
 * Extends `vendors` from mock.ts so search pagination has a realistic count.
 */
import { categories, vendors, type Vendor } from "@/lib/mock";

const extraVendors: Vendor[] = [
  ["Bassline Productions", 4.6, 22, 195000, "verified", "/images/concert-lahore.jpg", "Event production"],
  ["Lumen Lighting Co.", 4.5, 18, 140000, "verified", "/images/concert-stage.jpg", "Sound and lights"],
  ["Ravi Audio Works", 4.4, 15, 120000, "listed", "/images/sound-crew.jpg", "Sound and lights"],
  ["Mall Road Live", 4.6, 27, 230000, "trusted", "/images/concert-lahore.jpg", "Event production"],
  ["Echo Stage Systems", 4.3, 11, 155000, "listed", "/images/sound-crew-wide.jpg", "Sound and lights"],
  ["Gulberg Sound Hire", 4.5, 20, 110000, "verified", "/images/sound-crew.jpg", "Sound and lights"],
  ["Shalimar Show Crew", 4.4, 14, 245000, "verified", "/images/concert-stage.jpg", "Event production"],
  ["Lahore Light Lab", 4.2, 9, 175000, "listed", "/images/sound-crew-wide.jpg", "Sound and lights"],
  ["Anarkali AV", 4.1, 8, 130000, "listed", "/images/concert-lahore.jpg", "Sound and lights"],
].map(([name, rating, reviews, from, tier, image, category]) => ({
  slug: String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, ""),
  name: name as string,
  city: "Lahore",
  category: category as string,
  categorySlug: "sound-and-lights",
  tier: tier as Vendor["tier"],
  rating: rating as number,
  reviews: reviews as number,
  from: from as number,
  image: image as string,
  responseTime: "Replies in 4 hours",
  blurb: "Sound, lighting and crew for concerts, launches and corporate shows.",
}));

export const allVendors: Vendor[] = [...vendors, ...extraVendors];

export const findVendor = (slug: string) => allVendors.find((v) => v.slug === slug);

export const findCategory = (slug: string) => categories.find((c) => c.slug === slug);

export const featuredHeading: Record<string, string> = {
  venues: "Featured venues",
  "sound-and-lights": "Featured production teams",
  "stage-and-decor": "Featured stage and decor teams",
  catering: "Featured caterers",
};

/* ------------------------------------------------------------------ */
/* Search                                                              */
/* ------------------------------------------------------------------ */

export const cities = ["Lahore", "Islamabad", "Rawalpindi", "Karachi"];

export const budgets = [
  { value: "0-100000", label: "Up to PKR 100,000", min: 0, max: 100000 },
  { value: "100000-250000", label: "PKR 100,000 – 250,000", min: 100000, max: 250000 },
  { value: "250000-500000", label: "PKR 250,000 – 500,000", min: 250000, max: 500000 },
  { value: "any", label: "Any budget", min: 0, max: Infinity },
];

export const subtypes = ["Live production", "Sound only", "Lighting only", "Full show crew"];
export const capacities = ["Up to 100 guests", "100+ guests", "200+ guests", "500+ guests"];
export const ratings = [
  { value: "4", label: "4 stars and above" },
  { value: "4.5", label: "4.5 stars and above" },
  { value: "any", label: "Any rating" },
];

export const sorts = [
  { value: "top", label: "Top rated" },
  { value: "price-asc", label: "Price, low to high" },
  { value: "price-desc", label: "Price, high to low" },
];

export type SearchQuery = {
  category: string;
  subtype: string;
  city: string;
  budget: string;
  date: string;
  capacity: string;
  rating: string;
  verified: string;
  sort: string;
  view: string;
  page: number;
  state?: string;
};

/** Broad defaults: /search with no filters shows every listed vendor. */
export const defaultQuery: SearchQuery = {
  category: "any",
  subtype: "any",
  city: "any",
  budget: "any",
  date: "",
  capacity: "any",
  rating: "any",
  verified: "off",
  sort: "top",
  view: "list",
  page: 1,
};

export const PAGE_SIZE = 3;

export function parseQuery(sp: Record<string, string | string[] | undefined>): SearchQuery {
  const get = (k: keyof SearchQuery) => {
    const v = sp[k];
    return Array.isArray(v) ? v[0] : v;
  };
  return {
    category: get("category") ?? defaultQuery.category,
    subtype: get("subtype") ?? defaultQuery.subtype,
    city: get("city") ?? defaultQuery.city,
    budget: get("budget") ?? defaultQuery.budget,
    date: get("date") ?? defaultQuery.date,
    capacity: get("capacity") ?? defaultQuery.capacity,
    rating: get("rating") ?? defaultQuery.rating,
    verified: get("verified") ?? defaultQuery.verified,
    sort: get("sort") ?? defaultQuery.sort,
    view: get("view") === "grid" ? "grid" : "list",
    page: Math.max(1, Number(get("page")) || 1),
    state: get("state"),
  };
}

/** Build a /search URL, keeping the current query and overriding some keys. */
export function searchHref(q: SearchQuery, patch: Partial<SearchQuery> = {}) {
  const merged = { ...q, ...patch };
  const params = new URLSearchParams();
  (Object.keys(merged) as (keyof SearchQuery)[]).forEach((k) => {
    const v = merged[k];
    if (v === undefined || k === "state") return;
    if (String(v) !== String(defaultQuery[k])) params.set(k, String(v));
  });
  const s = params.toString();
  return s ? `/search?${s}` : "/search";
}

export function runSearch(q: SearchQuery) {
  const budget = budgets.find((b) => b.value === q.budget) ?? budgets[3];
  const minRating = q.rating === "any" ? 0 : Number(q.rating);
  const matches = allVendors
    .filter((v) => q.category === "any" || v.categorySlug === q.category)
    .filter((v) => q.city === "any" || v.city === q.city)
    .filter((v) => v.from >= budget.min && v.from <= budget.max)
    .filter((v) => v.rating >= minRating)
    .filter((v) => q.verified !== "on" || v.tier !== "listed")
    .sort((a, b) =>
      q.sort === "price-asc" ? a.from - b.from : q.sort === "price-desc" ? b.from - a.from : b.rating - a.rating,
    );
  const pages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const page = Math.min(q.page, pages);
  const start = (page - 1) * PAGE_SIZE;
  return { total: matches.length, pages, page, start, items: matches.slice(start, start + PAGE_SIZE) };
}

/** Number of filters that differ from "any" — shown on the mobile Filters button. */
export function activeFilterCount(q: SearchQuery) {
  return [q.category !== "any", q.city !== "any", q.budget !== "any", q.rating !== "any", q.verified === "on"].filter(
    Boolean,
  ).length;
}

/* ------------------------------------------------------------------ */
/* Vendor detail                                                       */
/* ------------------------------------------------------------------ */

const galleryPool = [
  "/images/grand-atrium.jpg",
  "/images/concert-stage.jpg",
  "/images/sound-crew-wide.jpg",
  "/images/concert-lahore.jpg",
  "/images/sound-crew.jpg",
];

export function vendorDetail(v: Vendor) {
  const gallery = [v.image, ...galleryPool.filter((g) => g !== v.image)].slice(0, 4);
  const isVenue = v.categorySlug === "venues";
  const packages = isVenue
    ? [
        { name: "Atrium takeover", price: v.from, note: "Full venue, 6 pm to midnight" },
        { name: "Garden terrace", price: Math.round(v.from * 0.6), note: "Up to 120 guests" },
      ]
    : [
        { name: "Core show package", price: v.from, note: "Crew, setup and strike" },
        { name: "Full production", price: Math.round(v.from * 1.6), note: "Adds lighting design and show calling" },
      ];
  return {
    gallery,
    priceLabel: isVenue ? "Venue hire from" : "Packages from",
    packages,
    availability: {
      month: "February 2027",
      days: [
        { day: 15, open: true },
        { day: 16, open: true },
        { day: 17, open: false },
        { day: 18, open: true, selected: true },
        { day: 19, open: true },
        { day: 20, open: false },
        { day: 21, open: true },
      ],
    },
    reviews: [
      { author: "Hira A.", stars: 5, text: "The crew was ready before doors opened." },
      { author: "Usman K.", stars: 5, text: "Clear quote, no surprises on the day." },
    ],
    whatsapp: `https://wa.me/923001234567?text=${encodeURIComponent(`Hi ${v.name}, I found you on MEHFLIX.`)}`,
  };
}
