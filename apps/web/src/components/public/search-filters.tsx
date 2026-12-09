"use client";

import Form from "next/form";
import Link from "next/link";
import { useId, useState } from "react";
import { buttonClass } from "@/components/ui";
import { cn } from "@/lib/cn";
import { budgets, capacities, ratings, type SearchQuery } from "@/lib/search-query";

const boxSelect =
  "mt-0.5 w-full appearance-none bg-transparent pr-6 text-[15px] text-ink tnum outline-none cursor-pointer";

function Box({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="relative border border-line bg-white px-3 py-2.5 focus-within:border-ink focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-gel">
      <label htmlFor={id} className="block text-xs font-bold text-muted">
        {label}
      </label>
      {children}
    </div>
  );
}

function Chevron() {
  return (
    <span aria-hidden className="pointer-events-none absolute bottom-3 right-3 text-xs">
      ⌄
    </span>
  );
}

/**
 * Filters for /search. Always visible as a sidebar on large screens;
 * on small screens it collapses behind a "Filters (n)" button and opens as a sheet.
 */
export function SearchFilters({
  query,
  activeCount,
  clearHref,
  sortSlot,
  options,
}: {
  query: SearchQuery;
  activeCount: number;
  clearHref: string;
  sortSlot?: React.ReactNode;
  /** Filter options from /api/config; null when they couldn't be loaded (only "Any" is offered). */
  options: { categories: { slug: string; name: string }[]; cities: string[]; subtypes: string[] } | null;
}) {
  const opts = options ?? { categories: [], cities: [], subtypes: [] };
  const [open, setOpen] = useState(false);
  const uid = useId();
  const id = (k: string) => `${uid}-${k}`;
  const panelId = id("panel");

  return (
    <div>
      {/* Mobile toolbar */}
      <div className="flex items-center gap-3 lg:hidden">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((o) => !o)}
          className="inline-flex min-h-11 items-center gap-2 bg-rev-blue px-4 text-sm font-bold tnum"
        >
          Filters ({activeCount})
        </button>
        {sortSlot}
      </div>

      <div
        id={panelId}
        className={cn(
          open ? "fixed inset-0 z-40 flex flex-col justify-end bg-ink/40 lg:static lg:block lg:bg-transparent" : "hidden lg:block",
        )}
        onClick={(e) => {
          if (e.target === e.currentTarget) setOpen(false);
        }}
      >
        <Form
          action="/search"
          aria-label="Filters"
          className={cn(
            "flex flex-col gap-2 bg-white p-3.5 lg:border lg:border-line",
            open && "max-h-[88dvh] overflow-y-auto border-t-[1.5px] border-ink px-5 pb-5 pt-3 lg:max-h-none lg:border-t lg:px-3.5",
          )}
          onSubmit={() => setOpen(false)}
        >
          {open && <span aria-hidden className="mx-auto mb-2 block h-1 w-11 bg-line lg:hidden" />}
          <div className="mb-1 flex items-center justify-between">
            <h2 className={cn("text-lg", open ? "font-display text-[1.75rem] lg:font-sans lg:text-lg" : "")}>Filters</h2>
            {open && (
              <button type="button" onClick={() => setOpen(false)} className="min-h-11 px-2 text-sm font-bold lg:hidden">
                Close
              </button>
            )}
          </div>
          <input type="hidden" name="sort" value={query.sort} />
          {query.view === "grid" && <input type="hidden" name="view" value="grid" />}

          <Box id={id("category")} label="Category">
            <select id={id("category")} name="category" defaultValue={query.category} className={boxSelect}>
              {opts.categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
              <option value="any">Any category</option>
            </select>
            <Chevron />
          </Box>
          {opts.subtypes.length > 0 && (
            <Box id={id("subtype")} label="Subtype">
              <select id={id("subtype")} name="subtype" defaultValue={query.subtype} className={boxSelect}>
                {opts.subtypes.map((s) => (
                  <option key={s}>{s}</option>
                ))}
                <option value="any">Any subtype</option>
              </select>
              <Chevron />
            </Box>
          )}
          <Box id={id("city")} label="City">
            <select id={id("city")} name="city" defaultValue={query.city} className={boxSelect}>
              {opts.cities.map((c) => (
                <option key={c}>{c}</option>
              ))}
              <option value="any">Any city</option>
            </select>
            <Chevron />
          </Box>
          <Box id={id("budget")} label="Budget">
            <select id={id("budget")} name="budget" defaultValue={query.budget} className={boxSelect}>
              {budgets.map((b) => (
                <option key={b.value} value={b.value}>
                  {b.label}
                </option>
              ))}
            </select>
            <Chevron />
          </Box>
          <Box id={id("date")} label="Date">
            <input id={id("date")} name="date" type="date" defaultValue={query.date} className={boxSelect} />
          </Box>
          <Box id={id("capacity")} label="Capacity">
            <select id={id("capacity")} name="capacity" defaultValue={query.capacity} className={boxSelect}>
              {capacities.map((c) => (
                <option key={c}>{c}</option>
              ))}
              <option value="any">Any size</option>
            </select>
            <Chevron />
          </Box>
          <Box id={id("rating")} label="Rating">
            <select id={id("rating")} name="rating" defaultValue={query.rating} className={boxSelect}>
              {ratings.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
            <Chevron />
          </Box>
          <div className="border border-line bg-white px-3 py-2.5 has-focus-visible:outline-2 has-focus-visible:outline-gel">
            <span className="block text-xs font-bold text-muted" id={id("verified-label")}>
              Verified only
            </span>
            <label className="mt-0.5 flex min-h-6 cursor-pointer items-center gap-2 text-[15px]">
              <input
                type="checkbox"
                name="verified"
                value="on"
                defaultChecked={query.verified === "on"}
                aria-labelledby={id("verified-label")}
                className="h-4 w-4 accent-ink"
              />
              On
            </label>
          </div>

          {/* Wrapped so the responsive display utilities don't fight buttonClass's inline-flex */}
          <div className="mt-2 lg:hidden">
            <button type="submit" className={buttonClass("primary", "md", "w-full")}>
              Show results
            </button>
          </div>
          <div className="mt-2 hidden lg:block">
            <button type="submit" className={buttonClass("ink", "md", "w-full")}>
              Apply filters
            </button>
          </div>
          <Link href={clearHref} className={buttonClass("secondary", "md", "w-full border border-line")} onClick={() => setOpen(false)}>
            Clear filters
          </Link>
        </Form>
      </div>
    </div>
  );
}
