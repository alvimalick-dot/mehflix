import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumb, ButtonLink, Display, Dot, StateStrip, TrustBand, buttonClass } from "@/components/ui";
import { Gallery } from "@/components/public/gallery";
import { DataSourceBadge } from "@/components/ui/data-source";
import { ApiError } from "@/lib/api/client";
import { load } from "@/lib/api/load";
import { getVendor, type VendorDetail } from "@/lib/api/marketplace";
import { cn, pkr } from "@/lib/cn";
import { categories } from "@/lib/mock";
import { findVendor, vendorDetail } from "@/lib/mock-public";

/** Live vendor from the API; demo vendor if the API is offline; null if the API says it doesn't exist. */
async function loadVendor(slug: string) {
  return load(
    async () => {
      try {
        return await getVendor(slug);
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) return null;
        throw err;
      }
    },
    () => {
      const v = findVendor(slug);
      return v ? { vendor: { ...v, id: v.slug, images: [v.image] }, detail: vendorDetail(v) as VendorDetail } : null;
    },
  );
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const { data } = await loadVendor(slug);
  return { title: data ? `${data.vendor.name} · MEHFLIX` : "Vendor not found · MEHFLIX" };
}

export default async function VendorPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const loaded = await loadVendor(slug);
  if (!loaded.data) notFound();
  const { vendor, detail: d } = loaded.data;
  const category = categories.find((c) => c.slug === vendor.categorySlug);
  const quoteHref = `/host/quotes/request?vendor=${vendor.slug}`;

  const actions = (
    <>
      <ButtonLink href={quoteHref} size="lg" className="w-full">
        Request quote
      </ButtonLink>
      <a
        href={d.whatsapp}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonClass("secondary", "lg", "w-full")}
      >
        Chat on WhatsApp
      </a>
    </>
  );

  return (
    <div className="pb-24 lg:pb-0">
      <DataSourceBadge loaded={loaded} />
      <Breadcrumb
        className="mb-4"
        items={[
          { label: "Browse", href: "/" },
          ...(category ? [{ label: category.name, href: `/browse/${category.slug}` }] : []),
          { label: vendor.name },
        ]}
      />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px] lg:gap-10">
        <div className="min-w-0">
          <Gallery images={d.gallery} name={vendor.name} />

          <TrustBand tier={vendor.tier} className="mt-4" />
          <Display className="mt-4 text-[2.25rem] leading-[1.05] md:text-[3rem]">{vendor.name}</Display>
          <p className="mt-3 text-muted tnum md:text-lg">
            {vendor.city}
            <Dot />
            <span aria-label={`Rated ${vendor.rating} out of 5 from ${vendor.reviews} reviews`}>
              <span aria-hidden>★</span> {vendor.rating.toFixed(1)} ({vendor.reviews} reviews)
            </span>
            {vendor.capacity && (
              <>
                <Dot />
                {vendor.capacity}
              </>
            )}
            {vendor.responseTime && !vendor.capacity && (
              <>
                <Dot />
                {vendor.responseTime}
              </>
            )}
          </p>
          <p className="mt-3 max-w-2xl">{vendor.blurb}</p>
          <p className="mt-4 border-t border-line pt-4 lg:hidden">
            <span className="block text-sm font-bold">{d.priceLabel}</span>
            <span className="mt-1 block font-display text-[2rem] leading-none tnum">{vendor.from > 0 ? pkr(vendor.from) : "On request"}</span>
            <span className="mt-2 block text-sm text-muted">Protected advance available when you book.</span>
          </p>

          <div className="mt-8 grid gap-4 md:mt-12 md:grid-cols-3 md:gap-5">
            <DetailCard title="Packages">
              {d.packages.length === 0 && <p className="text-sm text-muted">No packages yet. Request a quote for pricing.</p>}
              <ul className="divide-y divide-line">
                {d.packages.map((p, i) => (
                  <li key={i} className="py-2 first:pt-0 last:pb-0">
                    <p className="font-bold">{p.name}</p>
                    {p.note && <p className="mt-1 text-sm text-muted">{p.note}</p>}
                    <p className="mt-1 text-sm tnum">{p.price > 0 ? pkr(p.price) : "Priced on request"}</p>
                  </li>
                ))}
              </ul>
            </DetailCard>

            <DetailCard title="Availability">
              {d.availability ? (
                <>
                  <p className="font-bold">{d.availability.month}</p>
                  <ul className="mt-4 grid grid-cols-7 gap-0.5" aria-label={`Dates in ${d.availability.month}`}>
                    {d.availability.days.map((day) => (
                      <li key={day.day}>
                        <span
                          className={cn(
                            "inline-flex size-8 items-center justify-center rounded-full text-sm tnum",
                            day.selected
                              ? "bg-ink font-bold text-white"
                              : day.open
                                ? "text-ink"
                                : "text-muted line-through decoration-muted",
                          )}
                        >
                          {day.day}
                          <span className="sr-only">
                            {day.selected ? ", your event date, available" : day.open ? ", available" : ", booked"}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 text-xs text-muted">Struck-through dates are booked.</p>
                </>
              ) : (
                <>
                  <p className="font-bold">Ask for your date</p>
                  <p className="mt-2 text-sm text-muted">Request a quote with your event date and the vendor confirms availability in their reply.</p>
                </>
              )}
            </DetailCard>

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

        {/* Price card */}
        <aside aria-label="Price and booking" className="hidden border border-line bg-white p-5 lg:sticky lg:top-6 lg:block">
          <p className="text-sm font-bold">{d.priceLabel}</p>
          <p className="mt-3 font-display text-[2.5rem] leading-none tnum">{vendor.from > 0 ? pkr(vendor.from) : "On request"}</p>
          <p className="mt-4 text-muted">Protected advance available when you book.</p>
          {vendor.responseTime && <p className="mt-1 text-sm text-muted">{vendor.responseTime}.</p>}
          <div className="mt-6 hidden flex-col gap-3 lg:flex">{actions}</div>
        </aside>
      </div>

      {/* Mobile action bar */}
      <div className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-2 gap-3 border-t border-line bg-white px-5 py-3 lg:hidden">
        {actions}
      </div>

      <StateStrip empty="No packages yet" error="Couldn't load vendor details" />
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
