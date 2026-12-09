import type { Metadata } from "next";
import { Button, Display, PageHeader, StateStrip } from "@/components/ui";
import { ScreenLabel, StickyActions } from "@/components/host-quotes/bits";
import { pkr } from "@/lib/cn";
import { ADVANCE_RATE, bookings, hostQuotes, latestRevision, quoteById } from "@/lib/mock-host-bookings";

export const metadata: Metadata = { title: "Pay the protected advance · MEHFLIX" };

const methods = [
  { value: "jazzcash", name: "JazzCash", desc: "Pay with your mobile wallet" },
  { value: "easypaisa", name: "Easypaisa", desc: "Pay with your mobile wallet" },
  { value: "card", name: "Card", desc: "Visa or Mastercard" },
  { value: "bank", name: "Bank transfer", desc: "Transfer from your bank" },
];

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<{ quote?: string }> }) {
  const { quote: quoteId } = await searchParams;
  const quote = (quoteId && quoteById(quoteId)) || hostQuotes[0]!;
  const total = latestRevision(quote).price;
  const advance = Math.round(total * ADVANCE_RATE);
  const pct = Math.round(ADVANCE_RATE * 100);
  const bookingId = bookings.find((b) => b.quoteId === quote.id)?.id ?? "MF-204";

  return (
    <>
      <ScreenLabel>04 / Protected advance</ScreenLabel>
      <PageHeader
        crumbs={[{ label: "Bookings", href: "/host/bookings" }, { label: "Pay advance" }]}
        title="Pay the protected advance"
        subtitle={`Booking with ${quote.vendor} · ${quote.event}`}
      />

      <form action={`/host/bookings/${bookingId}/confirmed`} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_405px] lg:gap-6">
        <section aria-labelledby="pay-method" className="md:border md:border-line md:bg-white md:p-5">
          <Display as="h2" className="mb-4 text-[1.6rem] max-md:sr-only">
            <span id="pay-method">Choose a payment method</span>
          </Display>
          <fieldset>
            <legend className="sr-only">Payment method</legend>
            <div className="flex flex-col gap-3">
              {methods.map((m, i) => (
                <label
                  key={m.value}
                  className="group flex cursor-pointer flex-col border border-line bg-white px-3.5 py-3 has-checked:border-[1.5px] has-checked:border-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-gel"
                >
                  <input type="radio" name="method" value={m.value} defaultChecked={i === 0} className="sr-only" />
                  <span className="flex items-center gap-1.5 text-sm font-bold max-md:text-ink md:text-xs md:text-muted">
                    <span aria-hidden className="h-2.5 w-2.5 rounded-full border border-muted group-has-checked:border-ink group-has-checked:bg-ink" />
                    {m.name}
                  </span>
                  <span className="mt-1 max-md:text-sm">{m.desc}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <StickyActions className="md:mt-11 md:justify-end">
            <Button type="submit" className="md:min-w-60">
              Pay <span className="tnum">{pkr(advance)}</span>
            </Button>
          </StickyActions>
        </section>

        <aside aria-labelledby="booking-summary" className="order-first bg-ink p-4 text-white md:min-h-71.5 md:p-5 lg:order-none">
          <h2 id="booking-summary" className="font-display text-[1.75rem] max-md:sr-only">
            Booking summary
          </h2>
          <p className="text-xs font-bold md:hidden">
            Protected advance <span aria-hidden>/</span> <span className="tnum">{pct}%</span>
          </p>
          <p className="mt-2 font-display text-[2.25rem] tnum md:hidden">{pkr(advance)}</p>
          <dl className="mt-4 hidden space-y-4 md:block tnum">
            <div className="flex gap-2">
              <dt>Quote total</dt>
              <dd>
                <span aria-hidden>· </span>
                {pkr(total)}
              </dd>
            </div>
            <div className="flex gap-2">
              <dt>Advance ({pct}%)</dt>
              <dd>
                <span aria-hidden>· </span>
                {pkr(advance)}
              </dd>
            </div>
          </dl>
          <p className="mt-4 hidden md:block">Your advance is protected when you book through MEHFLIX.</p>
          <p className="mt-2 text-sm text-white/80 md:mt-6">
            The rest, {pkr(total - advance)}, is paid to {quote.vendor} after the event.
          </p>
        </aside>
      </form>
      <p className="mt-4 text-sm text-muted md:hidden">Your advance is protected when you book through MEHFLIX.</p>

      <StateStrip empty="No invoice available yet" error="Couldn’t load payment details" />
    </>
  );
}
