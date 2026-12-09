import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ButtonLink, buttonClass, Display, PageHeader, StateStrip } from "@/components/ui";
import { BookingTicket } from "@/components/ui/production";
import { ScreenLabel, StickyActions } from "@/components/host-quotes/bits";
import { DataSourceBadge } from "@/components/ui/data-source";
import { bookingRef, loadBooking } from "@/lib/api/host";
import { cn, pkr } from "@/lib/cn";
import { bookingStages, type Booking } from "@/lib/mock-host-bookings";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return { title: `Booking #${bookingRef(id)} · MEHFLIX` };
}

function invoiceHref(b: Booking) {
  const text = [
    `MEHFLIX invoice #${bookingRef(b.id)}`,
    `${b.vendor} · ${b.activity} · ${b.date}`,
    `Event: ${b.event}, ${b.city}`,
    `Quote total: ${pkr(b.total)}`,
    `Protected advance paid: ${pkr(b.advance)}`,
    `Balance due to vendor: ${pkr(b.total - b.advance)}`,
  ].join("\n");
  return `data:text/plain;charset=utf-8,${encodeURIComponent(text)}`;
}

export default async function BookingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const loaded = await loadBooking(id);
  const b = loaded.data;
  if (!b) notFound();
  const ref = bookingRef(b.id);
  const paid = b.paidAdvance > 0;

  const reached = bookingStages.findIndex((s) => s.key === b.stage);
  const done = (i: number) => i <= reached;
  const mobileNote = (i: number) => (i === 2 && done(i) ? pkr(b.advance) : done(i) ? "Complete" : "Pending");
  const completed = b.stage === "completed";
  const wa = b.whatsapp ?? `/host/inbox?thread=${b.vendorSlug}`;
  const stageLabel = b.closed ? (b.statusLabel ?? "Closed") : (bookingStages.find((s) => s.key === b.stage)?.label ?? b.stage);
  const next = completed
    ? { href: `/host/bookings/${b.id}/review`, label: "Write a review" }
    : b.closed
      ? null
      : b.stage === "accepted"
        ? { href: `/host/checkout?booking=${b.id}`, label: "Pay advance" }
        : { href: `/host/bookings/${b.id}/complete`, label: "Confirm completion" };

  return (
    <>
      <DataSourceBadge loaded={loaded} />
      <ScreenLabel>01 / Booking detail</ScreenLabel>
      <PageHeader
        crumbs={[{ label: "Bookings", href: "/host/bookings" }, { label: `#${ref}` }]}
        title={`Booking #${ref}`}
        subtitle={
          <>
            {b.vendor} · {b.date}
            <span className="hidden md:inline"> · {stageLabel}</span>
          </>
        }
      />

      {/* Status: horizontal steps on desktop, timeline list on mobile */}
      <section aria-labelledby="overview" className="border-[1.5px] border-ink bg-white px-3 pt-2 pb-1 md:pb-3">
        <Display as="h2" className="text-[1.75rem]">
          <span id="overview">
            <span className="md:hidden">Status timeline</span>
            <span className="hidden md:inline">Booking overview</span>
          </span>
        </Display>
        <ol className="mt-2 md:mt-3 md:grid md:grid-cols-4">
          {bookingStages.map((s, i) => (
            <li
              key={s.key}
              aria-current={i === reached ? "step" : undefined}
              className={cn(
                "flex min-h-11 items-center gap-2 border-t-[1.5px] border-ink py-2 font-bold md:min-h-0 md:border-t-0 md:py-3",
                i > 0 && "md:border-l-[1.5px] md:pl-3",
              )}
            >
              <span aria-hidden className="w-4 text-center">
                {done(i) ? "✓" : "○"}
              </span>
              {s.label}
              <span className="ml-auto pr-0.5 font-normal text-muted tnum md:sr-only">
                <span className="sr-only">: </span>
                {mobileNote(i)}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <Display as="h2" className="mt-8 text-[1.75rem] md:sr-only">
        Booking documents
      </Display>

      <div className="mt-4 grid gap-4 md:mt-5 md:grid-cols-2 md:gap-4">
        <section aria-labelledby="invoice" className="md:min-h-27.5 md:border md:border-line md:bg-white md:p-4">
          <h3 id="invoice" className="font-bold tnum max-md:sr-only md:text-lg">
            Invoice #{ref}
          </h3>
          <p className="mt-2 hidden text-sm text-muted tnum md:block">
            {pkr(b.advance)} advance {paid ? "paid" : "due"} <span aria-hidden>·</span>{" "}
            <a href={invoiceHref(b)} download={`MEHFLIX-invoice-${ref}.txt`} className="underline-offset-4 hover:underline">
              Download invoice
            </a>
          </p>
          <a
            href={invoiceHref(b)}
            download={`MEHFLIX-invoice-${ref}.txt`}
            className={buttonClass("secondary", "md", "w-full md:hidden")}
          >
            Download invoice
          </a>
        </section>
        <section aria-labelledby="refund" className="md:min-h-27.5 md:border md:border-line md:bg-white md:p-4">
          <h3 id="refund" className="font-bold md:text-lg">
            Refund information
          </h3>
          <details className="group mt-2 text-sm text-muted">
            <summary className="flex min-h-8 cursor-pointer list-none items-center gap-1 hover:underline [&::-webkit-details-marker]:hidden">
              View the terms of your protected advance.
              <span aria-hidden className="group-open:rotate-180">⌄</span>
            </summary>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-ink">
              <li>MEHFLIX holds your {pkr(b.advance)} advance until you confirm completion.</li>
              <li>If the vendor cancels, the full advance comes back to you within 7 working days.</li>
              <li>If you cancel 14 or more days before {b.date}, 80% of the advance is refunded.</li>
            </ul>
          </details>
        </section>
      </div>

      <div className="mt-4 grid gap-4 md:mt-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-center">
        <div className="border border-line bg-white px-3.5 py-3">
          <div className="text-xs font-bold text-muted">Vendor contact</div>
          <p className="mt-1 tnum">
            {b.vendor} ·{" "}
            {b.vendorPhone ? (
              <a href={`tel:${b.vendorPhone.replace(/\s/g, "")}`} className="hover:underline">{b.vendorPhone}</a>
            ) : (
              <Link href={`/host/inbox?thread=${b.vendorSlug}`} className="hover:underline">Message in Inbox</Link>
            )}
          </p>
        </div>
        <div className="hidden gap-4 md:flex md:justify-between">
          <a href={wa} target="_blank" rel="noreferrer" className={buttonClass("secondary", "md", "min-w-57 border-line text-sm")}>
            Chat on WhatsApp
          </a>
          {next && (
            <ButtonLink href={next.href} className="min-w-65">
              {next.label}
            </ButtonLink>
          )}
        </div>
      </div>

      {/* Call sheets have no API yet: demo bookings only. */}
      {!b.live && (
        <Link href={`/host/events/${b.eventId}/call-sheets`} className={buttonClass("secondary", "md", "mt-4 w-full md:mt-8 md:w-57")}>
          Vendor call sheet
        </Link>
      )}

      <StickyActions className="md:hidden">
        {next && (
          <ButtonLink href={next.href} className="px-3">
            {next.label}
          </ButtonLink>
        )}
        <a href={wa} target="_blank" rel="noreferrer" className={buttonClass("secondary", "md", "px-3")}>
          Chat on WhatsApp
        </a>
      </StickyActions>

      <section aria-labelledby="ticket" className="mt-12">
        <Display as="h2" className="text-[1.75rem]">
          <span id="ticket">Booking ticket</span>
        </Display>
        <p className="mt-1 text-sm text-muted">Share this reference with your vendor and team.</p>
        <BookingTicket
          className="mt-4 max-w-222"
          bookingId={ref}
          callTime={b.callTime}
          activity={b.activity}
          vendor={`${b.vendor} · ${b.date}`}
          advance={b.advance}
        />
      </section>

      <StateStrip empty="No booking details yet" error="Couldn’t load booking" />
    </>
  );
}
