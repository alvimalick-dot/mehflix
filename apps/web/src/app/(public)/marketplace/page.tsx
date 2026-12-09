import Image from "next/image";
import Link from "next/link";
import { ButtonLink, Display, TrustBand } from "@/components/ui";
import { RunSheet } from "@/components/ui/production";
import { load } from "@/lib/api/load";
import { searchVendors } from "@/lib/api/marketplace";
import { eventTypes, productLaunch, vendors } from "@/lib/mock";

export default async function LandingPage() {
  // Top-rated live vendors; the design's demo vendors when the API is offline.
  const { data: featured } = await load(
    async () => (await searchVendors({ sort: "rating", page: 1, pageSize: 2 })).items,
    vendors.slice(0, 2),
  );
  return (
    <div className="flex flex-col gap-10">
      {/* Hero: the run sheet itself is the product shot */}
      <section className="grid items-start gap-8 lg:grid-cols-[1.55fr_1fr] lg:gap-10">
        <RunSheet dark title={productLaunch.title} meta={productLaunch.meta} lines={productLaunch.lines} className="order-2 lg:order-1" />
        <div className="order-1 lg:order-2">
          <Display className="text-[2.75rem] leading-[1.02] md:text-[4rem]">Plan the whole event on one run sheet.</Display>
          <p className="mt-5 max-w-md text-lg text-muted">
            Add a vendor to each call time. Compare quotes and book with a protected advance.
          </p>
          <ButtonLink href="/host/events/new" size="lg" className="mt-7">
            Start your run sheet
          </ButtonLink>
        </div>
      </section>

      {/* Three steps */}
      <ol className="grid gap-3 border-y-[1.5px] border-ink py-4 font-bold md:grid-cols-3">
        {["Add call times and activities", "Request and compare quotes", "Book and pay the advance"].map((s, i) => (
          <li key={s} className="flex gap-3">
            <span className="tnum">0{i + 1}</span>
            {s}
          </li>
        ))}
      </ol>

      {/* Event types */}
      <section aria-labelledby="types">
        <Display as="h2" className="text-[1.75rem]">
          <span id="types">Event types</span>
        </Display>
        <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-5">
          {eventTypes.map((t, i) => (
            <li key={t}>
              <Link
                href="/search"
                className={
                  "flex min-h-11 items-center border-[1.5px] border-ink px-3 font-bold " +
                  (i === 0 ? "bg-rev-blue" : "bg-white hover:bg-paper")
                }
              >
                {t}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Featured + trust */}
      <section className="grid gap-5 lg:grid-cols-[1.45fr_1fr]">
        <div className="border-[1.5px] border-ink bg-white p-4 md:p-5">
          <Display as="h2" className="text-[1.75rem]">
            Featured vendors
          </Display>
          <ul className="mt-4 grid gap-5 sm:grid-cols-2">
            {featured.map((v) => (
              <li key={v.slug}>
                <Link href={`/vendors/${v.slug}`} className="group flex gap-3">
                  <Image src={v.image} alt="" width={116} height={84} className="h-21 w-29 object-cover" />
                  <span>
                    <span className="block text-lg font-bold group-hover:underline">{v.name}</span>
                    <span className="text-sm text-muted">
                      {v.city} · {v.category}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="border-[1.5px] border-ink bg-white p-4 md:p-5">
          <Display as="h2" className="text-[1.75rem]">
            Trust and protected advance
          </Display>
          <div className="mt-4 flex flex-wrap gap-3">
            <TrustBand tier="listed" size="sm" />
            <TrustBand tier="verified" size="sm" />
            <TrustBand tier="trusted" size="sm" />
          </div>
          <p className="mt-5 text-muted">Book on MEHFLIX to pay a protected advance.</p>
        </div>
      </section>

      {/* Company events */}
      <section className="flex flex-wrap items-center justify-between gap-4 border-t-[1.5px] border-ink pt-5">
        <div>
          <Display as="h2" className="text-[1.75rem]">
            Company events
          </Display>
          <p className="mt-1 text-muted">Keep sessions, crew and spend on one run sheet.</p>
        </div>
        <ButtonLink href="/partner/onboarding" variant="secondary" size="lg">
          List your business
        </ButtonLink>
      </section>
    </div>
  );
}
