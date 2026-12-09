import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumb, Display, Dot, KeyValue, PageHeader, TrustBand } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { Gallery } from "@/components/public/gallery";
import { AddToPlan } from "@/components/plan/add-to-plan";
import { ApiError } from "@/lib/api/client";
import { loadOrError } from "@/lib/api/load";
import { getCategories, getVendor, getVendorCalendar } from "@/lib/api/marketplace";
import { cn } from "@/lib/cn";
import { readPlan } from "@/lib/plan-draft";

/** Vendor from the API; `null` data when the API says it doesn't exist. */
function loadVendor(slug: string) {
  return loadOrError(async () => {
    try {
      return await getVendor(slug);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 400)) return null;
      throw err;
    }
  });
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const loaded = await loadVendor(slug);
  if (!loaded.ok) return { title: "Vendor · MEHFLIX" };
  return { title: loaded.data ? `${loaded.data.vendor.name} · MEHFLIX` : "Vendor not found · MEHFLIX" };
}

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

function pktToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());
}

function shiftMonth(month: string, by: number) {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function longDate(day: string) {
  return new Date(`${day}T12:00:00+05:00`).toLocaleDateString("en-PK", { weekday: "short", day: "numeric", month: "long", timeZone: "Asia/Karachi" });
}

export default async function VendorPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const plan = await readPlan();
  const today = pktToday();
  const planDays = [...new Set((plan?.sessions ?? []).map((s) => s.date).filter((d) => d >= today))].sort();
  const askedMonth = typeof sp.month === "string" && MONTH.test(sp.month) ? sp.month : undefined;
  const month = askedMonth ?? (planDays[0] ?? today).slice(0, 7);

  const [loaded, cats, cal] = await Promise.all([
    loadVendor(slug),
    loadOrError(getCategories),
    loadOrError(() => getVendorCalendar(slug, month)),
  ]);
  if (!loaded.ok) {
    return (
      <div>
        <PageHeader crumbs={[{ label: "Browse", href: "/marketplace" }, { label: "Vendor" }]} title="Vendor" />
        <LoadError message={loaded.message} retryHref={`/vendors/${encodeURIComponent(slug)}`} />
      </div>
    );
  }
  if (!loaded.data) notFound();
  const { vendor, detail: d } = loaded.data;
  const category = cats.ok ? cats.data.find((c) => c.uiSlug === vendor.categorySlug) : undefined;
  const inPlan = Boolean(plan?.items.some((i) => i.vendorId === vendor.id));
  const busy = new Set(cal.ok ? cal.data.busyDays : []);
  const planDaysThisMonth = planDays.filter((p) => p.startsWith(month));
  const busyOnPlan = planDaysThisMonth.filter((p) => busy.has(p));

  // Calendar grid, Monday first.
  const [y, m] = month.split("-").map(Number) as [number, number];
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const offset = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const monthLabel = new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString("en-PK", { month: "long", year: "numeric", timeZone: "UTC" });
  const canGoBack = month > today.slice(0, 7);

  const sessions = (plan?.sessions ?? []).map((s) => ({ key: s.key, name: s.name, date: s.date }));

  return (
    <div className="pb-28 lg:pb-0">
      <Breadcrumb
        className="mb-4"
        items={[
          { label: "Browse", href: "/marketplace" },
          ...(category ? [{ label: category.name, href: `/browse/${category.uiSlug}` }] : []),
          { label: vendor.name },
        ]}
      />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px] lg:gap-10">
        <div className="min-w-0">
          {d.gallery.length > 0 ? (
            <Gallery images={d.gallery} name={vendor.name} />
          ) : (
            <p className="border border-line bg-white p-5 text-muted">This vendor hasn’t added photos yet.</p>
          )}

          <TrustBand tier={vendor.tier} className="mt-4" />
          <Display className="mt-4 text-[2.25rem] leading-[1.05] md:text-[3rem]">{vendor.name}</Display>
          <p className="mt-3 text-muted tnum md:text-lg">
            {vendor.category}
            <Dot />
            {vendor.city}
            <Dot />
            <span aria-label={`Rated ${vendor.rating} out of 5 from ${vendor.reviews} reviews`}>
              {vendor.reviews > 0 ? (
                <>
                  <span aria-hidden>★</span> {vendor.rating.toFixed(1)} ({vendor.reviews} {vendor.reviews === 1 ? "review" : "reviews"})
                </>
              ) : (
                "No reviews yet"
              )}
            </span>
            {vendor.capacity && (
              <>
                <Dot />
                {vendor.capacity}
              </>
            )}
          </p>
          {planDaysThisMonth.length > 0 && cal.ok && (
            <p className={cn("mt-3 inline-block border-[1.5px] px-3 py-1.5 text-sm font-bold", busyOnPlan.length ? "border-warning" : "border-success text-success")}>
              {busyOnPlan.length
                ? `Already booked on ${busyOnPlan.map(longDate).join(", ")}. Our team can suggest someone similar.`
                : `Free on ${planDaysThisMonth.map(longDate).join(", ")}`}
            </p>
          )}
          {vendor.blurb && <p className="mt-4 max-w-2xl">{vendor.blurb}</p>}

          <div className="mt-8 grid gap-4 md:mt-12 md:grid-cols-2 md:gap-5">
            <DetailCard title="What they offer">
              {d.packages.length === 0 && <p className="text-sm text-muted">Our team will get you a price for exactly what you need.</p>}
              <ul className="divide-y divide-line">
                {d.packages.map((p, i) => (
                  <li key={p.id ?? i} className="py-2 first:pt-0 last:pb-0">
                    <p className="font-bold">{p.name}</p>
                    {p.note && <p className="mt-1 text-sm text-muted">{p.note}</p>}
                    <p className="mt-1 text-sm tnum">{p.priceText}</p>
                  </li>
                ))}
              </ul>
              {vendor.categorySlug === "venues" && <p className="mt-3 text-xs text-muted">Venue prices are for the place only. Food and decor are separate.</p>}
            </DetailCard>

            <DetailCard title="Availability">
              <div className="flex items-center justify-between">
                {canGoBack ? (
                  <Link href={`/vendors/${vendor.slug}?month=${shiftMonth(month, -1)}`} className="inline-flex min-h-11 min-w-11 items-center justify-center font-bold" aria-label="Previous month">
                    ←
                  </Link>
                ) : (
                  <span className="min-w-11" />
                )}
                <p className="font-bold">{monthLabel}</p>
                <Link href={`/vendors/${vendor.slug}?month=${shiftMonth(month, 1)}`} className="inline-flex min-h-11 min-w-11 items-center justify-center font-bold" aria-label="Next month">
                  →
                </Link>
              </div>
              {cal.ok ? (
                <>
                  <div aria-hidden className="mt-2 grid grid-cols-7 text-center text-xs text-muted">
                    {["M", "T", "W", "T", "F", "S", "S"].map((x, i) => (
                      <span key={i}>{x}</span>
                    ))}
                  </div>
                  <ul className="mt-1 grid grid-cols-7 gap-0.5 text-center" aria-label={`Dates in ${monthLabel}`}>
                    {Array.from({ length: offset }).map((_, i) => (
                      <li key={`pad-${i}`} aria-hidden />
                    ))}
                    {Array.from({ length: daysInMonth }).map((_, i) => {
                      const day = `${month}-${String(i + 1).padStart(2, "0")}`;
                      const isBusy = busy.has(day);
                      const isPast = day < today;
                      const isPlan = planDays.includes(day);
                      return (
                        <li key={day}>
                          <span
                            className={cn(
                              "inline-flex size-9 items-center justify-center rounded-full text-sm tnum",
                              isPlan && "ring-2 ring-gel",
                              isBusy ? "text-muted line-through decoration-muted" : isPast ? "text-line" : "text-ink",
                              isPlan && !isBusy && "bg-ink font-bold text-white",
                            )}
                          >
                            {i + 1}
                            <span className="sr-only">
                              {isPast ? ", past" : isBusy ? ", booked" : ", free"}
                              {isPlan ? ", your event date" : ""}
                            </span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  <p className="mt-3 text-xs text-muted">Struck-through days are already booked. Your event days are circled.</p>
                </>
              ) : (
                <p className="mt-2 text-sm text-muted">Availability couldn’t be loaded. Our team confirms the date with the vendor either way.</p>
              )}
            </DetailCard>

            {d.facts.length > 0 && (
              <DetailCard title="Details">
                <KeyValue items={d.facts} />
              </DetailCard>
            )}

            <DetailCard title="Reviews">
              {d.reviews.length === 0 && <p className="text-sm text-muted">No written reviews yet.</p>}
              <ul className="divide-y divide-line">
                {d.reviews.map((r, i) => (
                  <li key={i} className="py-2 first:pt-0 last:pb-0">
                    <p className="font-bold">
                      <span aria-label={`${r.stars} out of 5 stars`}>
                        <span aria-hidden>{"★".repeat(r.stars)}</span>
                      </span>
                      <Dot />
                      {r.author}
                    </p>
                    <p className="mt-1 text-sm text-muted">“{r.text}”</p>
                  </li>
                ))}
              </ul>
            </DetailCard>
          </div>
        </div>

        {/* Price + plan card */}
        <aside aria-label="Price and plan" className="hidden border border-line bg-white p-5 lg:sticky lg:top-6 lg:block">
          <p className="text-sm font-bold">{vendor.categorySlug === "venues" ? "Venue hire" : "Price"}</p>
          <p className="mt-2 font-display text-[1.75rem] leading-tight tnum">{vendor.priceText}</p>
          <p className="mt-2 text-sm text-muted">
            Add {vendor.name} to your plan. Our team confirms the date and gets you the final price. You don’t need to call anyone.
          </p>
          <div className="mt-5">
            <AddToPlan vendorId={vendor.id} slug={vendor.slug} sessions={sessions} inPlan={inPlan} />
          </div>
        </aside>
      </div>

      {/* Mobile action bar */}
      <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white px-5 py-3 lg:hidden">
        <p className="mb-2 text-sm font-bold tnum">{vendor.priceText}</p>
        <AddToPlan vendorId={vendor.id} slug={vendor.slug} sessions={sessions} inPlan={inPlan} compact />
      </div>
    </div>
  );
}

function DetailCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border border-line bg-white p-4">
      <Display as="h2" className="mb-4 text-[1.4rem]">
        {title}
      </Display>
      {children}
    </section>
  );
}
