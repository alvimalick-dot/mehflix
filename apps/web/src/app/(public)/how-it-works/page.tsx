import type { Metadata } from "next";
import { ButtonLink, Display, KeyValue, PageHeader, TrustBand, type Tier } from "@/components/ui";
import { RunSheet } from "@/components/ui/production";
import { productLaunch } from "@/lib/mock";

export const metadata: Metadata = { title: "How it works · MEHFLIX" };

const steps = [
  {
    title: "Add call times and activities",
    body: "Start a run sheet for your event. Each line is a call time, an activity and the vendor slot it needs.",
  },
  {
    title: "Request and compare quotes",
    body: "Send one brief to several vendors. Quotes land on the same line, so you compare price, scope and revisions side by side.",
  },
  {
    title: "Book and pay the advance",
    body: "Accept a quote and pay the advance on MEHFLIX. The line turns to booked and the vendor gets your run sheet.",
  },
];

const tiers: { tier: Tier; body: string }[] = [
  { tier: "listed", body: "Business details and contact number confirmed. Check reviews before you book." },
  { tier: "verified", body: "Identity, business registration and past work checked by the MEHFLIX team." },
  { tier: "trusted", body: "Verified, with at least ten completed MEHFLIX bookings and a rating of 4.5 or above." },
];

export default function HowItWorksPage() {
  return (
    <div className="flex flex-col gap-12">
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "How it works" }]}
        title="How MEHFLIX works"
        subtitle="Plan on one run sheet, compare real quotes and book with a protected advance."
        className="mb-0"
      />

      <section aria-labelledby="steps" className="grid items-start gap-8 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <Display as="h2" className="text-[1.75rem]">
            <span id="steps">Three steps</span>
          </Display>
          <ol className="mt-4 border-t-[1.5px] border-ink">
            {steps.map((s, i) => (
              <li key={s.title} className="flex gap-4 border-b border-line py-5">
                <span className="font-display text-[1.75rem] leading-none tnum">0{i + 1}</span>
                <div>
                  <h3 className="text-lg font-bold">{s.title}</h3>
                  <p className="mt-1 text-muted">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <RunSheet title={productLaunch.title} meta={productLaunch.meta} lines={productLaunch.lines} />
      </section>

      <section aria-labelledby="tiers" className="border-[1.5px] border-ink bg-white p-4 md:p-6">
        <Display as="h2" className="text-[1.75rem]">
          <span id="tiers">Trust tiers</span>
        </Display>
        <p className="mt-1 text-muted">Every vendor wears a wristband. Read the stripe, the symbol and the label together.</p>
        <ul className="mt-5 grid gap-5 md:grid-cols-3">
          {tiers.map((t) => (
            <li key={t.tier} className="flex flex-col gap-3">
              <TrustBand tier={t.tier} />
              <p className="text-sm">{t.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="advance" className="grid items-start gap-6 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <Display as="h2" className="text-[1.75rem]">
            <span id="advance">Protected advance</span>
          </Display>
          <p className="mt-2 max-w-xl text-muted">
            When you book on MEHFLIX, your advance is held until the vendor checks in on the day. If the vendor cancels, you get
            the advance back in full.
          </p>
        </div>
        <div className="border border-line bg-white p-4 md:p-5">
          <KeyValue
            items={[
              ["Quote accepted", "PKR 432,000"],
              ["Advance today (30%)", "PKR 129,600"],
              ["Held until", "Vendor check-in"],
              ["If the vendor cancels", "Full refund"],
            ]}
          />
        </div>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-4 border-t-[1.5px] border-ink pt-5">
        <div>
          <Display as="h2" className="text-[1.75rem]">
            Ready to plan?
          </Display>
          <p className="mt-1 text-muted">Start with a run sheet, or list your business to get requests.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/partner/onboarding" variant="secondary" size="lg">
            List your business
          </ButtonLink>
          <ButtonLink href="/host/events/new" size="lg">
            Start your run sheet
          </ButtonLink>
        </div>
      </section>
    </div>
  );
}
