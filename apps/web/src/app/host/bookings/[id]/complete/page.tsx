import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ButtonLink, PageHeader } from "@/components/ui";
import { LabeledBox, ScreenLabel, StickyActions } from "@/components/host-quotes/bits";
import { pkr } from "@/lib/cn";
import { bookingById } from "@/lib/mock-host-bookings";

export const metadata: Metadata = { title: "Confirm completion · MEHFLIX" };

export default async function ConfirmCompletionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const b = bookingById(id);
  if (!b) notFound();

  return (
    <>
      <ScreenLabel>Confirm completion</ScreenLabel>
      <PageHeader
        crumbs={[
          { label: "Bookings", href: "/host/bookings" },
          { label: `#${b.id}`, href: `/host/bookings/${b.id}` },
          { label: "Confirm completion" },
        ]}
        title="Did everything go to plan?"
        subtitle="Confirm only after the vendor has completed the booking."
      />
      <div className="flex max-w-185.5 flex-col gap-3">
        <LabeledBox label={<span className="text-sm text-ink">Booking #{b.id}</span>}>
          <span className="text-sm tnum">
            {b.vendor} · {b.activity} · {b.date}
          </span>
        </LabeledBox>
        <LabeledBox label={<span className="text-sm text-ink">Event</span>}>
          <span className="text-sm">{b.event}</span>
        </LabeledBox>
        <LabeledBox label={<span className="text-sm text-ink">Payment</span>}>
          <span className="text-sm tnum">
            Confirming releases the {pkr(b.advance)} protected advance to {b.vendor}.
          </span>
        </LabeledBox>
      </div>
      <StickyActions className="md:mt-10">
        <ButtonLink href={`/host/bookings/${b.id}/review`} className="px-3 md:min-w-42">
          Confirm complete
        </ButtonLink>
        <ButtonLink href={`/host/inbox?thread=mehflix`} variant="secondary" className="border-line px-3 md:min-w-42">
          Get help
        </ButtonLink>
      </StickyActions>
    </>
  );
}
