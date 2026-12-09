"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState, useTransition } from "react";
import { Display } from "@/components/ui";
import { cn } from "@/lib/cn";
import { ConfirmDialog } from "./confirm-dialog";
import { ActionNotice, dangerButton, outlineButton } from "./fields";

export type TableRow = {
  id: string;
  /** Accessible name for the row checkbox, e.g. the vendor name. */
  label: string;
  cells: React.ReactNode[];
  /** Value matched by the Filter menu (usually the status). */
  filter?: string;
  /** Value used by the Sort menu. */
  sort?: string | number;
};

export type BulkAction = {
  label: string;
  /** Past-tense verb for the confirmation line, e.g. "Suspended". */
  done: string;
  tone?: "outline" | "primary" | "danger";
  /** Server action run on the selected row ids (live data). Without it the action is simulated (demo data). */
  run?: (ids: string[]) => Promise<{ error?: string; info?: string }>;
  /** Ask before running (consequential actions). */
  confirm?: { title: string; body?: string; confirmLabel: string; tone?: "primary" | "danger" };
  /** The API has no endpoint for this yet: explain instead of pretending it worked. */
  unavailable?: string;
};

export type Pagination = {
  page: number;
  pageCount: number;
  /** Path the pager links to; `page` (and `extra` params) are added as the query string. */
  basePath: string;
  pageSize: number;
  extra?: Record<string, string | undefined>;
};

/* ------------------------------------------------------------------ */
/* Dropdown menu button (Filter / Sort / Bulk actions)                 */
/* ------------------------------------------------------------------ */

function MenuButton({
  label,
  items,
  value,
  onSelect,
  disabled,
}: {
  label: string;
  items: string[];
  value?: string;
  onSelect: (item: string) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrap} className="relative">
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={menuId}
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={cn(outlineButton, "min-w-24 px-4")}
      >
        {label}
        {value && <span className="font-normal text-muted">· {value}</span>}
        <span aria-hidden className="text-xs">
          ⌄
        </span>
      </button>
      {open && (
        <ul id={menuId} className="absolute right-0 z-20 mt-1 min-w-52 border-[1.5px] border-ink bg-white py-1 shadow-sm">
          {items.map((it) => (
            <li key={it}>
              <button
                type="button"
                aria-pressed={value === it}
                onClick={() => {
                  onSelect(it);
                  setOpen(false);
                }}
                className={cn(
                  "flex min-h-11 w-full items-center gap-2 px-4 text-left text-sm hover:bg-paper",
                  value === it && "font-bold",
                )}
              >
                <span aria-hidden className="w-3">
                  {value === it ? "✓" : ""}
                </span>
                {it}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Data table with selection, filter, sort, bulk actions, pager        */
/* ------------------------------------------------------------------ */

const SORTS = ["Default order", "Ascending", "Descending"];

export function DataTable({
  title,
  columns,
  rows,
  total,
  noun = "records",
  bulkActions = [],
  footerActions = false,
  pagination,
  className,
}: {
  title: string;
  columns: string[];
  rows: TableRow[];
  /** Total across all pages (for "Showing 1–4 of 24"). */
  total: number;
  noun?: string;
  bulkActions?: BulkAction[];
  /** Repeat the bulk actions as buttons under the table (People, Reviews boards). */
  footerActions?: boolean;
  /** Real server-side paging (live data). Without it the pager is the static design. */
  pagination?: Pagination;
  className?: string;
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<string>("All");
  const [sort, setSort] = useState<string>(SORTS[0]!);
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);
  const [confirming, setConfirming] = useState<BulkAction | null>(null);
  const [pending, startTransition] = useTransition();
  const headingId = useId();

  const filters = useMemo(
    () => ["All", ...Array.from(new Set(rows.map((r) => r.filter).filter(Boolean) as string[]))],
    [rows],
  );

  const visible = useMemo(() => {
    let out = filter === "All" ? rows : rows.filter((r) => r.filter === filter);
    if (sort !== SORTS[0]) {
      const dir = sort === "Ascending" ? 1 : -1;
      out = [...out].sort((a, b) => {
        const av = a.sort ?? a.label;
        const bv = b.sort ?? b.label;
        return (typeof av === "number" && typeof bv === "number" ? av - bv : String(av).localeCompare(String(bv))) * dir;
      });
    }
    return out;
  }, [rows, filter, sort]);

  const allSelected = visible.length > 0 && visible.every((r) => selected.has(r.id));

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(visible.map((r) => r.id)));
  }
  function toggle(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  }
  function runBulk(label: string) {
    const action = bulkActions.find((a) => a.label === label);
    if (!action) return;
    if (selected.size === 0) {
      setNotice({ text: `Select at least one row to ${label.toLowerCase()}.`, tone: "error" });
      return;
    }
    if (action.unavailable) {
      setNotice({ text: action.unavailable, tone: "error" });
      return;
    }
    if (action.confirm) {
      setConfirming(action);
      return;
    }
    execute(action);
  }

  function execute(action: BulkAction) {
    const chosen = rows.filter((r) => selected.has(r.id));
    const names = chosen.map((r) => r.label);
    if (!action.run) {
      setNotice({ text: `${action.done}: ${names.join(", ")}. Recorded in the audit log.`, tone: "success" });
      setSelected(new Set());
      return;
    }
    const run = action.run;
    startTransition(async () => {
      try {
        const res = await run(chosen.map((r) => r.id));
        if (res.error) setNotice({ text: res.error, tone: "error" });
        else {
          setNotice({ text: res.info ?? `${action.done}: ${names.join(", ")}. Recorded in the audit log.`, tone: "success" });
          setSelected(new Set());
        }
      } catch {
        setNotice({ text: "Something went wrong. Try again.", tone: "error" });
      }
    });
  }

  function pageHref(p: number) {
    if (!pagination) return "#";
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(pagination.extra ?? {})) if (v) q.set(k, v);
    if (p > 1) q.set("page", String(p));
    const qs = q.toString();
    return qs ? `${pagination.basePath}?${qs}` : pagination.basePath;
  }
  const selectedNames = rows.filter((r) => selected.has(r.id)).map((r) => r.label);

  const offset = pagination ? (pagination.page - 1) * pagination.pageSize : 0;
  const from = visible.length ? offset + 1 : 0;

  return (
    <div className={className}>
      <section aria-labelledby={headingId} className="border border-line bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4 md:px-4">
          <Display as="h2" className="text-xl md:text-[1.6rem]">
            <span id={headingId}>{title}</span>
          </Display>
          <div className="flex flex-wrap gap-2">
            <MenuButton
              label="Filter"
              items={filters}
              value={filter === "All" ? undefined : filter}
              onSelect={setFilter}
            />
            <MenuButton label="Sort" items={SORTS} value={sort === SORTS[0] ? undefined : sort} onSelect={setSort} />
            {bulkActions.length > 0 && (
              <MenuButton label="Bulk actions" items={bulkActions.map((a) => a.label)} onSelect={runBulk} disabled={pending} />
            )}
          </div>
        </div>

        <div className="mt-3 overflow-x-auto px-0 md:px-3" tabIndex={0} role="region" aria-label={`${title} table`}>
          <table className="w-full min-w-190 border-collapse text-left text-sm">
            <thead>
              <tr className="bg-paper">
                <th scope="col" className="w-10 py-3.5 pl-3 pr-1">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleAll}
                    aria-label="Select all rows"
                    className="h-4 w-4 accent-ink"
                  />
                </th>
                {columns.map((c) => (
                  <th key={c} scope="col" className="px-3 py-3.5 font-bold">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((r, i) => (
                <tr key={r.id} className={cn(i % 2 === 1 && "bg-paper", selected.has(r.id) && "bg-rev-blue/50")}>
                  <td className="py-4 pl-3 pr-1">
                    <input
                      type="checkbox"
                      checked={selected.has(r.id)}
                      onChange={() => toggle(r.id)}
                      aria-label={`Select ${r.label}`}
                      className="h-4 w-4 accent-ink"
                    />
                  </td>
                  {r.cells.map((c, j) =>
                    j === 0 ? (
                      <th key={j} scope="row" className="px-3 py-4 font-bold">
                        {c}
                      </th>
                    ) : (
                      <td key={j} className="px-3 py-4 tnum">
                        {c}
                      </td>
                    ),
                  )}
                </tr>
              ))}
              {visible.length === 0 && (
                <tr>
                  <td colSpan={columns.length + 1} className="px-3 py-8 text-center text-muted">
                    No {noun} match this filter.{" "}
                    <button type="button" className="font-bold text-ink hover:underline" onClick={() => setFilter("All")}>
                      Clear filters
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pb-8 pt-2">
          <p className="text-sm text-muted tnum" aria-live="polite">
            Showing {from}–{offset + visible.length} of {filter === "All" ? total : visible.length}
            {selected.size > 0 && <span className="font-bold text-ink"> · {selected.size} selected</span>}
          </p>
          {pagination ? (
            <Pager pagination={pagination} title={title} hrefFor={pageHref} />
          ) : (
          <nav aria-label={`${title} pages`}>
            <ul className="flex items-center border border-line px-3">
              <li>
                <button type="button" disabled aria-label="Previous page" className="min-h-11 min-w-9 font-bold disabled:text-muted">
                  ‹
                </button>
              </li>
              {[1, 2, 3].map((p) => (
                <li key={p}>
                  <button
                    type="button"
                    aria-current={p === 1 ? "page" : undefined}
                    aria-label={`Page ${p}`}
                    className={cn("min-h-11 min-w-9 text-sm font-bold tnum", p === 1 && "underline underline-offset-4")}
                  >
                    {p}
                  </button>
                </li>
              ))}
              <li>
                <button type="button" aria-label="Next page" className="min-h-11 min-w-9 font-bold">
                  ›
                </button>
              </li>
            </ul>
          </nav>
          )}
        </div>
      </section>

      {notice && (
        <div className="mt-4">
          <ActionNotice tone={notice.tone}>{notice.text}</ActionNotice>
        </div>
      )}

      {footerActions && bulkActions.length > 0 && (
        <div className="mt-14 flex flex-wrap gap-3.5">
          {bulkActions.map((a) => (
            <button
              key={a.label}
              type="button"
              disabled={pending}
              onClick={() => runBulk(a.label)}
              className={cn(
                a.tone === "primary"
                  ? "inline-flex min-h-11 items-center justify-center rounded-ctl bg-marquee px-6 text-sm font-bold text-on-marquee hover:bg-[#d42c22]"
                  : a.tone === "danger"
                    ? dangerButton
                    : outlineButton,
                "min-w-45 sm:min-w-50",
              )}
            >
              {a.label}
            </button>
          ))}
        </div>
      )}

      {confirming?.confirm && (
        <ConfirmDialog
          open
          title={confirming.confirm.title}
          body={confirming.confirm.body}
          confirmLabel={confirming.confirm.confirmLabel}
          tone={confirming.confirm.tone}
          onClose={() => setConfirming(null)}
          onConfirm={() => {
            const a = confirming;
            setConfirming(null);
            execute(a);
          }}
        >
          <p className="text-sm">
            <span className="font-bold">Selected:</span> {selectedNames.join(", ")}
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}

function Pager({ pagination, title, hrefFor }: { pagination: Pagination; title: string; hrefFor: (p: number) => string }) {
  const { page, pageCount } = pagination;
  const last = Math.max(1, pageCount);
  const start = Math.max(1, Math.min(page - 1, last - 2));
  const pages = Array.from({ length: Math.min(3, last) }, (_, i) => start + i);
  const arrow = "inline-flex min-h-11 min-w-9 items-center justify-center font-bold";
  return (
    <nav aria-label={`${title} pages`}>
      <ul className="flex items-center border border-line px-3">
        <li>
          {page > 1 ? (
            <Link href={hrefFor(page - 1)} aria-label="Previous page" className={arrow}>
              ‹
            </Link>
          ) : (
            <span aria-disabled="true" aria-label="Previous page" className={cn(arrow, "text-muted")}>
              ‹
            </span>
          )}
        </li>
        {pages.map((p) => (
          <li key={p}>
            <Link
              href={hrefFor(p)}
              aria-current={p === page ? "page" : undefined}
              aria-label={`Page ${p}`}
              className={cn("inline-flex min-h-11 min-w-9 items-center justify-center text-sm font-bold tnum", p === page && "underline underline-offset-4")}
            >
              {p}
            </Link>
          </li>
        ))}
        <li>
          {page < last ? (
            <Link href={hrefFor(page + 1)} aria-label="Next page" className={arrow}>
              ›
            </Link>
          ) : (
            <span aria-disabled="true" aria-label="Next page" className={cn(arrow, "text-muted")}>
              ›
            </span>
          )}
        </li>
      </ul>
    </nav>
  );
}
