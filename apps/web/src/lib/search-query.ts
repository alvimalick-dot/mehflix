/**
 * /search query string: parsing, defaults, URL building and the fixed filter options.
 * City and category options come from the API (`liveFilterOptions`).
 */

export const budgets = [
  { value: "0-100000", label: "Up to PKR 100,000", min: 0, max: 100000 },
  { value: "100000-250000", label: "PKR 100,000 – 250,000", min: 100000, max: 250000 },
  { value: "250000-500000", label: "PKR 250,000 – 500,000", min: 250000, max: 500000 },
  { value: "500000-plus", label: "PKR 500,000 and above", min: 500000, max: Infinity },
  { value: "any", label: "Any budget", min: 0, max: Infinity },
];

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
  /** Event type code from the plan (e.g. "wedding"), narrows vendors to ones that serve it. */
  eventType: string;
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
  eventType: "",
};

/** Results per page (the API pages results; this is the page size we ask for). */
export const PAGE_SIZE = 10;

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
    eventType: /^[a-z0-9_-]{2,80}$/.test(get("eventType") ?? "") ? get("eventType")! : "",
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

/** Number of filters that differ from "any" — shown on the mobile Filters button. */
export function activeFilterCount(q: SearchQuery) {
  return [q.category !== "any", q.city !== "any", q.budget !== "any", q.rating !== "any", q.verified === "on"].filter(Boolean)
    .length;
}
