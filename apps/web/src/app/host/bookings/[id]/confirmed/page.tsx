import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ButtonLink, PageHeader } from "@/components/ui";
import { BookingTicket } from "@/components/ui/production";
import { ScreenLabel, StickyActions } from "@/components/host-quotes/bits";
import { bookingById } from "@/lib/mock-host-bookings";

export const metadata: Metadata = { title: "Booking confirmed · MEHFLIX" };

export default async function BookingConfirmedPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const b = bookingById(id);
  if (!b) notFound();

  return (
    <>
      <ScreenLabel>05 / Payment success · stamp enters in 400 ms</ScreenLabel>
      <PageHeader
        crumbs={[{ label: "Bookings", href: "/host/bookings" }, { label: "Confirmed" }]}
        title="Booking confirmed"
        subtitle={
          <>
            <span className="md:hidden">
              {b.vendor} is booked for {b.event}.
            </span>
            <span className="hidden md:inline">Booking #{b.id}</span>
          </>
        }
      />
      <p role="status" className="sr-only">
        Booked. {b.activity} with {b.vendor}, booking {b.id}.
      </p>
      {/* The stamp animates once (~400 ms, transform + opacity). globals.css makes it static under reduced motion. */}
      <BookingTicket
        className="max-w-222"
        bookingId={b.id}
        callTime={b.callTime}
        activity={b.activity}
        vendor={`${b.vendor} · ${b.date}`}
        advance={b.advance}
        animateStamp
      />
      <p className="mt-6 text-muted md:hidden">Keep this reference for the vendor and your team.</p>
      <StickyActions className="md:mt-12">
        <ButtonLink href={`/host/bookings/${b.id}`} className="md:min-w-53">
          View booking
        </ButtonLink>
      </StickyActions>
      <p className="mt-6 hidden text-muted md:block">Save this reference for your vendor and team.</p>
    </>
  );
}
