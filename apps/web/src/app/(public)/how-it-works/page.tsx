import type { Metadata } from "next";
import { ButtonLink, Display, PageHeader, TrustBand, type Tier } from "@/components/ui";

export const metadata: Metadata = { title: "How it works · MEHFLIX" };

const steps = [
  {
    title: "Build your plan",
    body: "Browse venues, caterers, decor, sound, photographers and more for your wedding, birthday, company event or concert. Add the vendors you like to your plan, with a note for each.",
  },
  {
    title: "Our team gets you the best price",
    body: "Send the plan to Mehflix. Our team checks each vendor’s availability, negotiates on your behalf and sends you one proposal with a price per item.",
  },
  {
    title: "We run your event",
    body: "Agree the proposal and we book the vendors. An event manager from Mehflix is your single point of contact, before and on the day.",
  },
];

const tiers: { tier: Tier; body: string }[] = [
  { tier: "listed", body: "Business details and contact number confirmed by the Mehflix team." },
  { tier: "verified", body: "Identity, business registration and past work checked by the Mehflix team." },
  { tier: "trusted", body: "Verified, with a record of completed Mehflix events and strong reviews." },
];

export default function HowItWorksPage() {
  return (
    <div className="flex flex-col gap-12">
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "How it works" }]}
        title="How MEHFLIX works"
        subtitle="Plan your event. We handle the rest."
        className="mb-0"
      />

      <section aria-labelledby="steps">
        <Display as="h2" className="text-[1.75rem]">
          <span id="steps">Three steps</span>
        </Display>
        <ol className="mt-4 max-w-3xl border-t-[1.5px] border-ink">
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

      <section className="flex flex-wrap items-center justify-between gap-4 border-t-[1.5px] border-ink pt-5">
        <div>
          <Display as="h2" className="text-[1.75rem]">
            Ready to plan?
          </Display>
          <p className="mt-1 text-muted">Browse vendors for your event, or list your business on Mehflix.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/partner/onboarding" variant="secondary" size="lg">
            List your business
          </ButtonLink>
          <ButtonLink href="/marketplace" size="lg">
            Browse vendors
          </ButtonLink>
        </div>
      </section>
    </div>
  );
}
