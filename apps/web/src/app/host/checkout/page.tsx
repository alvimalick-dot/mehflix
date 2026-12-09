import type { Metadata } from "next";
import { Button, ButtonLink, Display, EmptyState, PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { ScreenLabel, StickyActions } from "@/components/host-quotes/bits";
import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import { payDeposit } from "@/app/actions/host";
import { loadBooking } from "@/lib/api/host";
import { isUuid } from "@/lib/api/host-format";
import { pkr } from "@/lib/cn";

export const metadata: Metadata = { title: "Pay the advance · MEHFLIX" };

const methods = [
  { value: "jazzcash", name: "JazzCash", desc: "Pay with your mobile wallet" },
  { value: "easypaisa", name: "Easypaisa", desc: "Pay with your mobile wallet" },
  { value: "card", name: "Card", desc: "Visa or Mastercard" },
  { value: "bank", name: "Bank transfer", desc: "Transfer from your bank" },
];

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<{ booking?: string }> }) {
  const { booking: bookingParam } = await searchParams;
  const crumbs = [{ label: "Bookings", href: "/host/bookings" }, { label: "Pay advance" }];

  if (!isUuid(bookingParam)) {
    return (
      <>
        <PageHeader crumbs={crumbs} title="Pay the advance" />
        <EmptyState
          title="Choose a booking to pay"
          body="Open an accepted booking and choose Pay advance."
          action={<ButtonLink href="/host/bookings">View bookings</ButtonLink>}
        />
      </>
    );
  }
  const res = await loadBooking(bookingParam);
  if (!res.ok) {
    return (
      <>
        <PageHeader crumbs={crumbs} title="Pay the advance" />
        <LoadError message={res.message} retryHref={`/host/checkout?booking=${bookingParam}`} />
      </>
    );
  }
  if (!res.data) notFound();
  const b = res.data;
  const view = {
    vendor: b.vendor,
    event: b.event,
    total: b.total,
    advance: b.advance,
    pct: b.total > 0 ? Math.round((b.advance / b.total) * 100) : 0,
    formAction: payDeposit.bind(null, b.id),
  };
  const { total, advance, pct } = view;
  const quote = { vendor: view.vendor, event: view.event };

  return (
    <>
      <ScreenLabel>04 / Advance</ScreenLabel>
      <PageHeader
        crumbs={[{ label: "Bookings", href: "/host/bookings" }, { label: "Pay advance" }]}
        title="Pay the advance"
        subtitle={`Booking with ${quote.vendor} · ${quote.event}`}
      />

      <form action={view.formAction} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_405px] lg:gap-6">
        <section aria-labelledby="pay-method" className="md:border md:border-line md:bg-white md:p-5">
          <input type="hidden" name="idempotencyKey" value={randomUUID()} />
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
            Advance <span aria-hidden>/</span> <span className="tnum">{pct}%</span>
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
          <p className="mt-4 hidden md:block">Test payment: no money is charged yet.</p>
          <p className="mt-2 text-sm text-white/80 md:mt-6">
            The rest, {pkr(total - advance)}, is paid to {quote.vendor} after the event.
          </p>
        </aside>
      </form>
      <p className="mt-4 text-sm text-muted md:hidden">Test payment: no money is charged yet.</p>
    </>
  );
}
