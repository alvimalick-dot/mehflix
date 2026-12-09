import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { loadOrError } from "@/lib/api/load";
import { getVendorBookings } from "@/lib/api/partner";
import { cn, pkr } from "@/lib/cn";
import { bookingStatusLabel } from "@/lib/partner-ui";
import type { BookingStatus } from "@/lib/types/partner";

export const metadata = { title: "Bookings · Partner workspace · MEHFLIX" };

const FILTERS: { id: "all" | BookingStatus; label: string }[] = [
  { id: "all", label: "All" },
  { id: "requested", label: "Requested" },
  { id: "accepted", label: "Accepted" },
  { id: "paid", label: "Advance paid" },
  { id: "completed", label: "Completed" },
];

const statusTone: Record<BookingStatus, string> = {
  requested: "bg-rev-yellow",
  paid: "bg-ink text-white",
  accepted: "bg-rev-blue",
  completed: "bg-paper",
  cancelled: "bg-paper text-muted",
  rejected: "bg-paper text-muted",
  expired: "bg-paper text-muted",
};

const PAGE_SIZE = 10;

function StatusTag({ status }: { status: BookingStatus }) {
  return (
    <span className={cn("inline-flex min-h-7 items-center rounded-full px-3 text-sm font-bold whitespace-nowrap", statusTone[status])}>
      {bookingStatusLabel[status]}
    </span>
  );
}

export default async function BookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; sort?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const loaded = await loadOrError(getVendorBookings, { signInNext: "/partner/bookings" });
  if (!loaded.ok) {
    return (
      <>
        <PageHeader crumbs={[{ label: "Bookings" }, { label: "Partner" }]} title="Bookings" />
        <LoadError message={loaded.message} retryHref="/partner/bookings" />
      </>
    );
  }
  const status = FILTERS.some((f) => f.id === sp.status) ? (sp.status as (typeof FILTERS)[number]["id"]) : "all";
  const sort = sp.sort === "desc" ? "desc" : "asc";
  const matching = loaded.data
    .filter((b) => status === "all" || b.status === status)
    .sort((a, b) => (sort === "asc" ? a.isoDate.localeCompare(b.isoDate) : b.isoDate.localeCompare(a.isoDate)));
  const pages = Math.max(1, Math.ceil(matching.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Number(sp.page) || 1));
  const rows = matching.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const qs = (p: { status?: string; sort?: string; page?: number }) => {
    const q = new URLSearchParams({ status: p.status ?? status, sort: p.sort ?? sort });
    if (p.page && p.page > 1) q.set("page", String(p.page));
    return `/partner/bookings?${q}`;
  };

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Bookings" }, { label: "Partner" }]}
        title="Bookings"
        subtitle={
          <>
            <span className="sm:hidden">Upcoming / Completed</span>
            <span className="hidden sm:inline">Track accepted, upcoming and completed work.</span>
          </>
        }
      />

      <section className="border-line sm:border sm:bg-white sm:p-4 md:p-5" aria-labelledby="bookings-title">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="bookings-title" className="font-display text-xl max-sm:sr-only md:text-[1.6rem]">
            Bookings table
          </h2>
          <div className="flex flex-wrap gap-2">
            <nav aria-label="Status filters" className="flex flex-wrap gap-2">
              {FILTERS.map((f) => (
                <Link
                  key={f.id}
                  href={qs({ status: f.id })}
                  aria-current={f.id === status ? "true" : undefined}
                  className={cn(
                    "inline-flex min-h-11 items-center border px-4 text-sm font-bold",
                    f.id === status ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink",
                  )}
                >
                  {f.label}
                </Link>
              ))}
            </nav>
            <Link
              href={qs({ sort: sort === "asc" ? "desc" : "asc" })}
              className="inline-flex min-h-11 items-center border border-line bg-white px-4 text-sm font-bold hover:border-ink"
            >
              Sort by date <span aria-hidden className="ml-1.5">{sort === "asc" ? "↑" : "↓"}</span>
              <span className="sr-only">, currently {sort === "asc" ? "earliest first" : "latest first"}</span>
            </Link>
          </div>
        </div>

        {rows.length === 0 ? (
          <p className="mt-6 border border-line bg-white p-4 text-muted">{loaded.data.length === 0 ? "No bookings yet." : "No bookings with this status."}</p>
        ) : (
          <>
            {/* Desktop / tablet table */}
            <table className="mt-4 hidden w-full border-collapse text-left tnum sm:table">
              <thead>
                <tr className="bg-paper text-sm">
                  {["Event", "Date", "City", "Quote total", "Status"].map((h) => (
                    <th key={h} scope="col" className="px-2.5 py-4 font-bold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((b, i) => (
                  <tr key={b.id} className={cn("hover:bg-rev-blue/40", i % 2 === 1 && "bg-paper")}>
                    <td className="px-2.5 py-5">
                      <Link href={`/partner/bookings/${b.id}`} className="font-bold underline-offset-4 hover:underline">
                        {b.event}
                      </Link>
                    </td>
                    <td className="px-2.5 py-5">{b.date}</td>
                    <td className="px-2.5 py-5">{b.city || "—"}</td>
                    <td className="px-2.5 py-5">{pkr(b.total)}</td>
                    <td className="px-2.5 py-5">
                      <StatusTag status={b.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Phone list */}
            <ul className="mt-4 flex flex-col gap-2 sm:hidden">
              {rows.map((b) => (
                <li key={b.id}>
                  <Link href={`/partner/bookings/${b.id}`} className="block border border-line bg-white px-3 py-2.5 hover:border-ink">
                    <span className="block font-bold">
                      {b.event} · {bookingStatusLabel[b.status]}
                    </span>
                    <span className="mt-0.5 block text-sm tnum">
                      {[b.date, b.city, pkr(b.total)].filter(Boolean).join(" · ")}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}

        <nav aria-label="Pagination" className="mt-8 flex justify-end">
          <ul className="flex items-center border border-line bg-white text-sm font-bold tnum">
            <li>
              {page > 1 ? (
                <Link href={qs({ page: page - 1 })} className="flex min-h-11 min-w-11 items-center justify-center hover:bg-paper" aria-label="Previous page">
                  <span aria-hidden>‹</span>
                </Link>
              ) : (
                <span aria-disabled className="flex min-h-11 min-w-11 items-center justify-center text-muted">
                  <span aria-hidden>‹</span>
                  <span className="sr-only">Previous page</span>
                </span>
              )}
            </li>
            {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
              <li key={p}>
                <Link
                  href={qs({ page: p })}
                  aria-current={p === page ? "page" : undefined}
                  aria-label={`Page ${p}`}
                  className={cn("flex min-h-11 min-w-11 items-center justify-center", p === page ? "underline underline-offset-4" : "hover:bg-paper")}
                >
                  {p}
                </Link>
              </li>
            ))}
            <li>
              {page < pages ? (
                <Link href={qs({ page: page + 1 })} className="flex min-h-11 min-w-11 items-center justify-center hover:bg-paper" aria-label="Next page">
                  <span aria-hidden>›</span>
                </Link>
              ) : (
                <span aria-disabled className="flex min-h-11 min-w-11 items-center justify-center text-muted">
                  <span aria-hidden>›</span>
                  <span className="sr-only">Next page</span>
                </span>
              )}
            </li>
          </ul>
        </nav>
      </section>

    </>
  );
}
