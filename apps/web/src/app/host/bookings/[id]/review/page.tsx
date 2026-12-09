import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { ScreenLabel } from "@/components/host-quotes/bits";
import { ReviewForm } from "@/components/host-quotes/review-form";
import { submitReview } from "@/app/actions/host";
import { bookingRef, loadBooking } from "@/lib/api/host";
import { LoadError } from "@/components/ui/load-error";

export const metadata: Metadata = { title: "Complete and review · MEHFLIX" };

export default async function ReviewBookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const loaded = await loadBooking(id);
  if (!loaded.ok) {
    return (
      <>
        <PageHeader crumbs={[{ label: "Bookings", href: "/host/bookings" }, { label: "Review" }]} title="Review" />
        <LoadError message={loaded.message} retryHref={`/host/bookings/${id}`} />
      </>
    );
  }
  const b = loaded.data;
  if (!b) notFound();
  const ref = bookingRef(b.id);

  return (
    <>
      <ScreenLabel>02 / Completion and review</ScreenLabel>
      <PageHeader
        crumbs={[
          { label: "Bookings", href: "/host/bookings" },
          { label: `#${ref}`, href: `/host/bookings/${b.id}` },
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
              Booking #{ref} · {b.vendor}
            </span>
          </>
        }
      />
      <div className="max-w-191.25">
        <ReviewForm
          bookingId={b.id}
          vendor={b.vendor}
          vendorSlug={b.vendorSlug}
          completed={b.stage === "completed"}
          action={submitReview.bind(null, b.id)}
        />
      </div>    </>
  );
}
