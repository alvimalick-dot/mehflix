import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ButtonLink, Display, EmptyState, PageHeader, TrustBand, buttonClass } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { SearchFilters } from "@/components/public/search-filters";
import { loadOrError } from "@/lib/api/load";
import { liveFilterOptions, liveSearch } from "@/lib/api/search";
import { VendorCard, VendorRowCard, priceFrom } from "@/components/public/vendor-card";
import { cn } from "@/lib/cn";
import type { Vendor } from "@/lib/types/vendor";
import { activeFilterCount, defaultQuery, parseQuery, searchHref, sorts, type SearchQuery } from "@/lib/search-query";

export const metadata: Metadata = { title: "Search vendors · MEHFLIX" };

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = parseQuery(await searchParams);
  const [loaded, options] = await Promise.all([loadOrError(() => liveSearch(query)), loadOrError(liveFilterOptions)]);
  const filterOptions = options.ok ? options.data : null;
  const result = loaded.ok ? loaded.data : null;
  const total = result?.total ?? 0;

  const category = filterOptions?.categories.find((c) => c.slug === query.category);
  const where = query.city === "any" ? "Pakistan" : query.city;
  const clearHref = searchHref({ ...defaultQuery, category: "any", city: "any", budget: "any", rating: "any" });

  const sortMenu = <SortMenu query={query} />;

  return (
    <div>
      <PageHeader
        crumbs={[
          { label: "Browse", href: "/marketplace" },
          category ? { label: category.name, href: `/browse/${category.slug}` } : { label: "All categories" },
        ]}
        title={`Find ${category ? category.name.toLowerCase() : "event vendors"} in ${where}`}
        subtitle={
          result
            ? `${total} ${total === 1 ? "vendor matches" : "vendors match"} your search${/^\d{4}-\d{2}-\d{2}$/.test(query.date) ? `, all free on ${new Date(`${query.date}T12:00:00+05:00`).toLocaleDateString("en-PK", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Karachi" })}` : ""}`
            : undefined
        }
        className="mb-6 md:mb-8"
      />

      <div className="grid items-start gap-6 lg:grid-cols-[292px_1fr]">
        <SearchFilters
          query={query}
          activeCount={activeFilterCount(query)}
          clearHref={clearHref}
          sortSlot={sortMenu}
          options={filterOptions}
        />

        <section aria-label="Search results" className="min-w-0">
          <div className="mb-4 hidden items-center justify-between gap-4 lg:flex">
            {sortMenu}
            <ViewToggle query={query} />
          </div>

          {!loaded.ok ? (
            <LoadError title="Search didn’t load" message={loaded.message} retryHref={searchHref(query)} />
          ) : !result || total === 0 || result.items.length === 0 ? (
            <EmptyState
              title="No vendors match these filters"
              body="Try widening your budget, choosing another city or clearing the filters."
              action={
                <ButtonLink href={clearHref} className="w-full sm:w-auto">
                  Clear filters
                </ButtonLink>
              }
              className="md:min-h-77.5"
            />
          ) : (
            <>
              {query.view === "grid" ? (
                <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {result.items.map((v) => (
                    <li key={v.slug}>
                      <VendorCard vendor={v} />
                    </li>
                  ))}
                </ul>
              ) : (
                <>
                  <ResultsTable items={result.items} start={result.start} total={total} />
                  <ul className="flex flex-col gap-2.5 md:hidden">
                    {result.items.map((v) => (
                      <li key={v.slug}>
                        <VendorRowCard vendor={v} />
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                <p className={cn("text-sm text-muted tnum", query.view === "list" && "md:hidden")}>
                  Showing {result.start + 1}–{result.start + result.items.length} of {total}
                </p>
                <Pagination query={query} page={result.page} pages={result.pages} />
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function SortMenu({ query }: { query: SearchQuery }) {
  const current = sorts.find((s) => s.value === query.sort) ?? sorts[0];
  return (
    <details className="group relative">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 border border-line bg-white px-4 text-sm font-bold lg:border-0 lg:bg-transparent lg:px-0 lg:text-muted [&::-webkit-details-marker]:hidden">
        <span className="hidden lg:inline">Sort:</span> {current.label} <span aria-hidden className="text-xs">⌄</span>
      </summary>
      <ul className="absolute left-0 top-12 z-30 w-56 border-[1.5px] border-ink bg-white py-1 shadow-[4px_4px_0_var(--color-ink)]">
        {sorts.map((s) => (
          <li key={s.value}>
            <Link
              href={searchHref(query, { sort: s.value, page: 1 })}
              aria-current={s.value === current.value ? "true" : undefined}
              className="flex min-h-11 items-center gap-2 px-4 text-sm hover:bg-paper aria-[current=true]:font-bold"
            >
              <span aria-hidden className="w-3">
                {s.value === current.value ? "✓" : ""}
              </span>
              {s.label}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}

function ViewToggle({ query }: { query: SearchQuery }) {
  const items = [
    { value: "grid", label: "Grid", icon: "▦" },
    { value: "list", label: "List", icon: "≡" },
  ];
  return (
    <div role="group" aria-label="Result view" className="flex border border-line bg-white p-0.5">
      {items.map((it) => {
        const active = query.view === it.value;
        return (
          <Link
            key={it.value}
            href={searchHref(query, { view: it.value })}
            aria-current={active ? "true" : undefined}
            className={cn(
              "inline-flex min-h-10 items-center gap-1.5 px-4 text-sm font-bold",
              active ? "bg-ink text-white" : "hover:bg-paper",
            )}
          >
            <span aria-hidden>{it.icon}</span>
            {it.label}
          </Link>
        );
      })}
    </div>
  );
}

function ResultsTable({ items, start, total }: { items: Vendor[]; start: number; total: number }) {
  return (
    <div className="hidden border-[1.5px] border-ink bg-white md:block">
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">Vendors matching your filters</caption>
        <TableHead />
        <tbody>
          {items.map((v) => (
            <tr key={v.slug} className="border-b-[1.5px] border-ink">
              <td className="py-3.5 pl-3 pr-4">
                <div className="flex items-center gap-4">
                  <Image src={v.image} alt="" width={116} height={91} className="h-22.75 w-29 shrink-0 object-cover" />
                  <div>
                    <Display as="h2" className="text-[1.6rem] leading-tight">
                      <Link href={`/vendors/${v.slug}`} className="hover:underline">
                        {v.name}
                      </Link>
                    </Display>
                    <p className="mt-1.5 text-muted">
                      {v.city} · {v.category}
                    </p>
                  </div>
                </div>
              </td>
              <td className="px-3">
                <TrustBand tier={v.tier} size="sm" />
              </td>
              <td className="px-3 font-bold whitespace-nowrap tnum">{priceFrom(v)}</td>
              <td className="pr-4 pl-2 text-right">
                <Link
                  href={`/vendors/${v.slug}`}
                  className={buttonClass("secondary", "lg")}
                  aria-label={`View vendor ${v.name}`}
                >
                  View vendor
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="px-4 py-3 text-sm text-muted tnum">
        Showing {start + 1}–{start + items.length} of {total}
      </p>
    </div>
  );
}

function TableHead() {
  return (
    <thead className="bg-ink text-white">
      <tr>
        <th scope="col" className="w-[46%] py-3 pl-4 font-bold">
          Vendor
        </th>
        <th scope="col" className="px-3 font-bold">
          Trust
        </th>
        <th scope="col" className="px-3 font-bold">
          Price from
        </th>
        <th scope="col" className="pr-4">
          <span className="sr-only">Action</span>
        </th>
      </tr>
    </thead>
  );
}

function Pagination({ query, page, pages }: { query: SearchQuery; page: number; pages: number }) {
  if (pages <= 1) return null;
  const cell = "inline-flex h-11 min-w-11 items-center justify-center px-2 font-bold tnum";
  return (
    <nav aria-label="Pagination" className="ml-auto border-[1.5px] border-ink bg-white px-2 md:px-10">
      <ul className="flex items-center gap-1">
        <li>
          {page > 1 ? (
            <Link href={searchHref(query, { page: page - 1 })} className={cn(cell, "hover:bg-paper")} aria-label="Previous page">
              ‹
            </Link>
          ) : (
            <span className={cn(cell, "text-line")} aria-hidden>
              ‹
            </span>
          )}
        </li>
        {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
          <li key={n}>
            <Link
              href={searchHref(query, { page: n })}
              aria-label={`Page ${n}`}
              aria-current={n === page ? "page" : undefined}
              className={cn(cell, n === page ? "bg-ink text-white" : "hover:bg-paper")}
            >
              {n}
            </Link>
          </li>
        ))}
        <li>
          {page < pages ? (
            <Link href={searchHref(query, { page: page + 1 })} className={cn(cell, "hover:bg-paper")} aria-label="Next page">
              ›
            </Link>
          ) : (
            <span className={cn(cell, "text-line")} aria-hidden>
              ›
            </span>
          )}
        </li>
      </ul>
    </nav>
  );
}
