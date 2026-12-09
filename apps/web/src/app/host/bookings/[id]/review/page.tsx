import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader, StateStrip } from "@/components/ui";
import { ScreenLabel } from "@/components/host-quotes/bits";
import { ReviewForm } from "@/components/host-quotes/review-form";
import { bookingById } from "@/lib/mock-host-bookings";

export const metadata: Metadata = { title: "Complete and review · MEHFLIX" };

export default async function ReviewBookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const b = bookingById(id);
  if (!b) notFound();

  return (
    <>
      <ScreenLabel>02 / Completion and review</ScreenLabel>
      <PageHeader
        crumbs={[
          { label: "Bookings", href: "/host/bookings" },
          { label: `#${b.id}`, href: `/host/bookings/${b.id}` },
          { label: "Review" },
        ]}
        title={
          <>
            <span className="md:hidden">How was the experience?</span>
            <span className="hidden md:inline">Complete and review the booking</span>
          </>
        }
        subtitle={
          <>
            <span className="md:hidden">Your feedback helps other hosts decide.</span>
            <span className="hidden md:inline">
              Booking #{b.id} · {b.vendor}
            </span>
          </>
        }
      />
      <div className="max-w-191.25">
        <ReviewForm bookingId={b.id} vendor={b.vendor} vendorSlug={b.vendorSlug} />
      </div>
      <StateStrip empty="Nothing to review yet" error="Couldn’t load this booking" />
    </>
  );
}
