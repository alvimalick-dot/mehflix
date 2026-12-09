import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ButtonLink, Display, EmptyState, PageHeader, StateStrip, TrustBand, buttonClass } from "@/components/ui";
import { SearchFilters } from "@/components/public/search-filters";
import { DataSourceBadge } from "@/components/ui/data-source";
import { load } from "@/lib/api/load";
import { liveFilterOptions, liveSearch } from "@/lib/api/search";
import { VendorCard, VendorRowCard } from "@/components/public/vendor-card";
import { cn, pkr } from "@/lib/cn";
import { categories, type Vendor } from "@/lib/mock";
import {
  PAGE_SIZE,
  activeFilterCount,
  defaultQuery,
  parseQuery,
  runSearch,
  searchHref,
  sorts,
  type SearchQuery,
} from "@/lib/mock-public";

export const metadata: Metadata = { title: "Search vendors · MEHFLIX" };

const nouns: Record<string, string> = {
  venues: "venues",
  "sound-and-lights": "event production",
  "stage-and-decor": "stage and decor",
  catering: "catering",
  any: "event vendors",
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = parseQuery(await searchParams);
  const state = query.state === "loading" || query.state === "empty" || query.state === "error" ? query.state : "results";
  const [loaded, options] = await Promise.all([
    load(() => liveSearch(query), () => runSearch(query)),
    load(liveFilterOptions, undefined),
  ]);
  const result = loaded.data;
  const isEmpty = state === "empty" || (state === "results" && result.total === 0);
  const total = isEmpty ? 0 : result.total;

  const category =
    options.data?.categories.find((c) => c.slug === query.category) ?? categories.find((c) => c.slug === query.category);
  const where = query.city === "any" ? "Pakistan" : query.city;
  const clearHref = searchHref({ ...defaultQuery, category: "any", city: "any", budget: "any", rating: "any" });

  const sortMenu = <SortMenu query={query} />;

  return (
    <div>
      <DataSourceBadge loaded={loaded} />
      <PageHeader
        crumbs={[
          { label: "Browse", href: "/" },
          category ? { label: category.name, href: `/browse/${category.slug}` } : { label: "All categories" },
        ]}
        title={`Find ${nouns[query.category] ?? nouns.any} in ${where}`}
        subtitle={
          state === "loading"
            ? `Finding available vendors in ${where}…`
            : `${total} ${total === 1 ? "vendor matches" : "vendors match"} your event brief`
        }
        className="mb-6 md:mb-8"
      />

      <div className="grid items-start gap-6 lg:grid-cols-[292px_1fr]">
        <SearchFilters
          query={query}
          activeCount={activeFilterCount(query)}
          clearHref={clearHref}
          sortSlot={sortMenu}
          options={options.data}
        />

        <section aria-label="Search results" className="min-w-0">
          <div className="mb-4 hidden items-center justify-between gap-4 lg:flex">
            {sortMenu}
            <ViewToggle query={query} />
          </div>

          {state === "loading" ? (
            <LoadingTable />
          ) : state === "error" ? (
            <EmptyState
              tone="error"
              title="Search didn't load."
              body="Your filters are still selected. Check your connection and try again."
              action={
                <ButtonLink href={searchHref(query)} className="w-full sm:w-auto">
                  Retry search
                </ButtonLink>
              }
            />
          ) : isEmpty ? (
            <EmptyState
              title="No vendors match these filters"
              body="Try widening your budget or choosing another date."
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

      <StateStrip empty="No vendors match your filters" error="Couldn't load search results" />
      <p className="no-print mt-3 text-xs text-muted">
        Preview states:{" "}
        <Link className="font-bold hover:underline" href="/search?state=loading">
          loading
        </Link>
        ,{" "}
        <Link className="font-bold hover:underline" href="/search?state=empty">
          no results
        </Link>
        ,{" "}
        <Link className="font-bold hover:underline" href="/search?state=error">
          error
        </Link>
      </p>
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
              <td className="px-3 font-bold whitespace-nowrap tnum">{pkr(v.from)}</td>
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
          From
        </th>
        <th scope="col" className="pr-4">
          <span className="sr-only">Action</span>
        </th>
      </tr>
    </thead>
  );
}

function LoadingTable() {
  return (
    <div role="status" aria-label="Loading vendors" className="border-[1.5px] border-ink bg-white">
      <table className="hidden w-full border-collapse text-left md:table" aria-hidden>
        <TableHead />
        <tbody>
          {Array.from({ length: PAGE_SIZE }).map((_, i) => (
            <tr key={i} className="border-b-[1.5px] border-ink">
              <td className="py-4 pl-4">
                <div className="flex items-center gap-6">
                  <span className="h-21.25 w-26 shrink-0 animate-skeleton bg-line" />
                  <span className="h-3 w-3/5 animate-skeleton bg-line" />
                </div>
              </td>
              <td className="px-3">
                <span className="block h-3 w-28 animate-skeleton bg-line" />
              </td>
              <td className="px-3">
                <span className="block h-3 w-24 animate-skeleton bg-line" />
              </td>
              <td className="pr-4">
                <span className="ml-auto block h-3 w-20 animate-skeleton bg-line" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="md:hidden" aria-hidden>
        {Array.from({ length: PAGE_SIZE }).map((_, i) => (
          <div key={i} className="flex gap-4 border-b border-line px-3 py-4">
            <span className="h-3 w-10 animate-skeleton bg-line" />
            <span className="h-3 w-24 animate-skeleton bg-line" />
            <span className="h-3 w-20 animate-skeleton bg-line" />
            <span className="ml-auto h-3 w-14 animate-skeleton bg-line" />
          </div>
        ))}
      </div>
      <p className="px-4 py-3 text-sm text-muted">Loading vendors…</p>
    </div>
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
