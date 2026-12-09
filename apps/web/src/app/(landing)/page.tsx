import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { startPlan } from "@/app/actions/plan";
import { PublicFooter, PublicHeader } from "@/components/shell/public";
import { VendorCard } from "@/components/public/vendor-card";
import { Button, ButtonLink, Display, Field, Input, Select } from "@/components/ui";
import { loadOrError } from "@/lib/api/load";
import { getCategories, getCities, getEventTypes, searchVendors } from "@/lib/api/marketplace";
import { categoryCopy } from "@/lib/content/categories";

export const metadata: Metadata = {
  title: "MEHFLIX · Plan your event. We handle the rest.",
  description: "Pick venues, caterers, decor and more for any event. Mehflix confirms them, gets you the best price and books everything.",
};

const steps = [
  { title: "Build your plan", body: "Browse vendors by category and add the ones you like to My plan. No sign-up needed." },
  { title: "Our team gets you the best price", body: "Send your plan. We confirm every vendor for your dates and negotiate one price for you." },
  { title: "We run your event", body: "Accept, pay a booking amount, and a Mehflix event manager takes charge on the day." },
];

const reasons = [
  { title: "One contact", body: "You talk to Mehflix only. We chase the vendors, so you don’t have to." },
  { title: "Checked vendors", body: "Every business is reviewed by our team before it’s listed." },
  { title: "A fair, clear price", body: "One proposal with the price for each vendor and the total. Ask us for a better price any time." },
  { title: "Someone in charge", body: "Your event manager handles the vendors on the day." },
];

function todayPkt() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());
}

export default async function LandingPage() {
  const [types, cities, cats, featured] = await Promise.all([
    loadOrError(getEventTypes),
    loadOrError(getCities),
    loadOrError(getCategories),
    loadOrError(() => searchVendors({ sort: "rating", page: 1, pageSize: 6 })),
  ]);
  const apiDown = !types.ok || !cities.ok;

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:inset-s-4 focus:top-4 focus:z-50 focus:bg-white focus:p-3">
        Skip to content
      </a>
      <PublicHeader />
      <main id="main" className="flex-1">
        {/* Hero + start */}
        <section className="relative overflow-hidden bg-ink text-white">
          <Image src="/images/landing-stage.jpg" alt="" fill priority sizes="100vw" className="object-cover opacity-35" />
          <div className="relative mx-auto max-w-320 px-5 py-16 md:px-10 md:py-24">
            <Display as="h1" className="max-w-3xl text-[2.5rem] leading-[1.05] text-white md:text-[4rem]">
              Plan your event. We handle the rest.
            </Display>
            <p className="mt-5 max-w-2xl text-lg text-white/90">
              Weddings, birthdays, company events, concerts and more. Pick the vendors you like, and our team confirms them, gets you the best price and books
              everything.
            </p>

            <form action={startPlan} className="mt-10 grid max-w-4xl gap-3 border-[1.5px] border-ink bg-white p-4 text-ink sm:grid-cols-[1.2fr_1fr_1fr_auto] sm:items-end">
              <Field label="What are you planning?" htmlFor="hero-type">
                <Select id="hero-type" name="eventType" required defaultValue="">
                  <option value="" disabled>
                    Choose an event
                  </option>
                  {types.ok &&
                    types.data.map((t) => (
                      <option key={t.code} value={t.code}>
                        {t.name}
                      </option>
                    ))}
                </Select>
              </Field>
              <Field label="City" htmlFor="hero-city">
                <Select id="hero-city" name="city" required defaultValue="">
                  <option value="" disabled>
                    Choose a city
                  </option>
                  {cities.ok &&
                    cities.data.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                </Select>
              </Field>
              <Field label="Date" htmlFor="hero-date">
                <Input id="hero-date" name="date" type="date" min={todayPkt()} />
              </Field>
              <Button type="submit" size="lg" disabled={apiDown}>
                Start planning
              </Button>
            </form>
            {apiDown && (
              <p role="alert" className="mt-3 text-sm text-white">
                We can’t load event types right now. Try again in a moment, or{" "}
                <Link href="/marketplace" className="font-bold underline">
                  browse vendors
                </Link>
                .
              </p>
            )}

            {types.ok && types.data.length > 0 && (
              <form action={startPlan} className="mt-6 flex flex-wrap gap-2" aria-label="Quick start by event type">
                {types.data.map((t) => (
                  <button
                    key={t.code}
                    type="submit"
                    name="eventType"
                    value={t.code}
                    className="min-h-11 border border-white/60 px-4 text-sm font-bold text-white hover:bg-white hover:text-ink"
                  >
                    {t.name}
                  </button>
                ))}
              </form>
            )}
          </div>
        </section>

        <div className="mx-auto grid max-w-320 gap-16 px-5 py-14 md:px-10 md:py-20">
          {/* How it works */}
          <section aria-labelledby="how">
            <Display as="h2" className="text-[2rem]">
              <span id="how">How it works</span>
            </Display>
            <ol className="mt-6 grid gap-4 md:grid-cols-3">
              {steps.map((s, i) => (
                <li key={s.title} className="border-t-[1.5px] border-ink pt-4">
                  <span className="font-display text-[2rem] leading-none tnum">0{i + 1}</span>
                  <h3 className="mt-2 text-lg font-bold">{s.title}</h3>
                  <p className="mt-1 text-muted">{s.body}</p>
                </li>
              ))}
            </ol>
          </section>

          {/* Categories */}
          {cats.ok && cats.data.length > 0 && (
            <section aria-labelledby="cats">
              <Display as="h2" className="text-[2rem]">
                <span id="cats">Everything for your event</span>
              </Display>
              <ul className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
                {cats.data.map((c) => (
                  <li key={c.slug}>
                    <Link href={`/browse/${c.uiSlug}`} className="group relative block aspect-[4/3] overflow-hidden bg-ink">
                      <Image src={categoryCopy(c.uiSlug, c.name).hero} alt="" fill sizes="(min-width: 768px) 300px, 50vw" className="object-cover opacity-70 transition-opacity group-hover:opacity-50" />
                      <span className="absolute inset-x-3 bottom-3 font-display text-[1.4rem] leading-tight text-white">{c.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Featured vendors */}
          {featured.ok && featured.data.items.length > 0 && (
            <section aria-labelledby="featured">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <Display as="h2" className="text-[2rem]">
                  <span id="featured">Top-rated vendors</span>
                </Display>
                <Link href="/search" className="inline-flex min-h-11 items-center font-bold hover:underline">
                  See all vendors →
                </Link>
              </div>
              <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {featured.data.items.map((v) => (
                  <li key={v.slug}>
                    <VendorCard vendor={v} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Why Mehflix */}
          <section aria-labelledby="why" className="border-[1.5px] border-ink bg-white p-5 md:p-8">
            <Display as="h2" className="text-[2rem]">
              <span id="why">Why plan with Mehflix</span>
            </Display>
            <ul className="mt-6 grid gap-6 md:grid-cols-4">
              {reasons.map((r) => (
                <li key={r.title}>
                  <h3 className="font-bold">{r.title}</h3>
                  <p className="mt-1 text-sm text-muted">{r.body}</p>
                </li>
              ))}
            </ul>
          </section>

          {/* Vendors */}
          <section className="flex flex-wrap items-center justify-between gap-4 border-t-[1.5px] border-ink pt-6">
            <div>
              <Display as="h2" className="text-[1.75rem]">
                Run an event business?
              </Display>
              <p className="mt-1 text-muted">List it on Mehflix for free. Our team sends you bookings.</p>
            </div>
            <ButtonLink href="/partner/onboarding" variant="secondary" size="lg">
              List your business
            </ButtonLink>
          </section>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
