/** /search backed by the API. */
import type { Vendor } from "@/lib/types/vendor";
import { budgets, PAGE_SIZE, type SearchQuery } from "@/lib/search-query";
import { getCategories, getCities, searchVendors } from "./marketplace";

export const LIVE_PAGE_SIZE = PAGE_SIZE;

export async function liveSearch(q: SearchQuery) {
  const budget = budgets.find((b) => b.value === q.budget);
  const guests = Number.parseInt(q.capacity, 10);
  const res = await searchVendors({
    category: q.category === "any" ? undefined : q.category,
    city: q.city === "any" ? undefined : q.city.toLowerCase().replace(/\s+/g, "-"),
    // A valid date means "free that whole PKT day".
    date: /^\d{4}-\d{2}-\d{2}$/.test(q.date) ? q.date : undefined,
    eventType: q.eventType || undefined,
    minRating: q.rating === "any" ? undefined : Number(q.rating),
    guests: Number.isFinite(guests) ? guests : undefined,
    budgetMin: budget && budget.value !== "any" ? budget.min : undefined,
    budgetMax: budget && budget.value !== "any" ? budget.max : undefined,
    // The API sorts by recommended / rating / newest; price sorts are applied to the current page below.
    sort: q.sort === "top" ? "rating" : "recommended",
    page: q.page,
    pageSize: LIVE_PAGE_SIZE,
  });

  let items: Vendor[] = res.items;
  // Not yet supported by the API: "verified only" and price ordering (page-local until the API adds them).
  if (q.verified === "on") items = items.filter((v) => v.tier !== "listed");
  if (q.sort === "price-asc") items = [...items].sort((a, b) => a.from - b.from);
  if (q.sort === "price-desc") items = [...items].sort((a, b) => b.from - a.from);

  return { total: res.total, pages: res.pages, page: res.page, start: (res.page - 1) * res.pageSize, items };
}

/** Filter dropdown options from the API config. */
export async function liveFilterOptions() {
  const [categories, cities] = await Promise.all([getCategories(), getCities()]);
  return {
    categories: categories.map((c) => ({ slug: c.uiSlug, name: c.name })),
    cities: cities.map((c) => c.name),
    subtypes: [] as string[],
  };
}
