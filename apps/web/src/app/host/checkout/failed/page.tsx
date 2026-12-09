import type { Metadata } from "next";
import { ButtonLink, Display, PageHeader } from "@/components/ui";
import { ScreenLabel, StickyActions } from "@/components/host-quotes/bits";
import { pkr } from "@/lib/cn";
import { DataSourceBadge } from "@/components/ui/data-source";
import { bookingRef, loadBooking } from "@/lib/api/host";
import { isUuid } from "@/lib/api/host-format";
import { bookingById } from "@/lib/mock-host-bookings";

export const metadata: Metadata = { title: "Payment didn’t go through · MEHFLIX" };

export default async function PaymentFailedPage({ searchParams }: { searchParams: Promise<{ booking?: string; reason?: string }> }) {
  const { booking: bookingId, reason } = await searchParams;
  const loaded = isUuid(bookingId) ? await loadBooking(bookingId) : null;
  const live = loaded?.data?.live ? loaded.data : null;
  const booking = live ?? bookingById(bookingId ?? "MF-204") ?? bookingById("MF-204")!;
  const retry = live ? `/host/checkout?booking=${live.id}` : `/host/checkout?quote=${booking.quoteId}`;
  const ref = bookingRef(booking.id);

  return (
    <>
      {loaded && <DataSourceBadge loaded={loaded} />}
      <ScreenLabel>06 / Payment failure</ScreenLabel>
      <PageHeader
        crumbs={[{ label: "Bookings", href: "/host/bookings" }, { label: "Payment" }]}
        title="Payment didn’t go through"
        subtitle={`Booking #${ref}`}
      />
      <section role="alert" className="mx-auto flex max-w-206.25 flex-col items-center border border-line bg-white px-6 py-12 text-center md:py-14">
        <span aria-hidden className="font-display text-[3.5rem] leading-none text-error">
          !
        </span>
        <Display as="h2" className="mt-6 text-[1.6rem] md:text-[2rem]">
          Your booking isn&rsquo;t confirmed yet
        </Display>
        <p className="mt-3 font-bold tnum md:hidden">{pkr(booking.advance)} advance</p>
        <p className="mt-3 text-muted">{reason?.slice(0, 300) || "Retry the payment or choose a different method."}</p>
        <ButtonLink href={retry} className="mt-10 hidden min-w-62 md:inline-flex">
          Choose payment method
        </ButtonLink>
      </section>
      <StickyActions className="md:hidden">
        <ButtonLink href={live ? retry : `/host/bookings/${booking.id}/confirmed`}>Try again</ButtonLink>
        <ButtonLink href={retry} variant="secondary">
          Change method
        </ButtonLink>
      </StickyActions>
    </>
  );
}
