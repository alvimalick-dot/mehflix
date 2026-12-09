import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ButtonLink, PageHeader, buttonClass } from "@/components/ui";
import { DataSourceBadge } from "@/components/ui/data-source";
import { confirmCompletion } from "@/app/actions/host";
import { ActionButton } from "@/components/host-quotes/action-button";
import { bookingRef, loadBooking } from "@/lib/api/host";
import { LabeledBox, ScreenLabel, StickyActions } from "@/components/host-quotes/bits";
import { pkr } from "@/lib/cn";

export const metadata: Metadata = { title: "Confirm completion · MEHFLIX" };

export default async function ConfirmCompletionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const loaded = await loadBooking(id);
  const b = loaded.data;
  if (!b) notFound();
  const ref = bookingRef(b.id);

  return (
    <>
      <DataSourceBadge loaded={loaded} />
      <ScreenLabel>Confirm completion</ScreenLabel>
      <PageHeader
        crumbs={[
          { label: "Bookings", href: "/host/bookings" },
          { label: `#${ref}`, href: `/host/bookings/${b.id}` },
          { label: "Confirm completion" },
        ]}
        title="Did everything go to plan?"
        subtitle="Confirm only after the vendor has completed the booking."
      />
      <div className="flex max-w-185.5 flex-col gap-3">
        <LabeledBox label={<span className="text-sm text-ink">Booking #{ref}</span>}>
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
      <StickyActions className="flex-wrap md:mt-10">
        {b.live ? (
          <ActionButton
            action={confirmCompletion.bind(null, b.id)}
            className={buttonClass("primary", "md", "min-w-0 flex-1 px-3 md:flex-none md:min-w-42")}
            pendingLabel="Confirming…"
            messageClassName="basis-full md:order-last"
          >
            Confirm complete
          </ActionButton>
        ) : (
          <ButtonLink href={`/host/bookings/${b.id}/review`} className="px-3 md:min-w-42">
            Confirm complete
          </ButtonLink>
        )}
        <ButtonLink href={`/host/inbox?thread=mehflix`} variant="secondary" className="border-line px-3 md:min-w-42">
          Get help
        </ButtonLink>
      </StickyActions>
    </>
  );
}
