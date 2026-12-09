import { notFound } from "next/navigation";
import { BoxField, Card, PageHeader, StateStrip } from "@/components/ui";
import { Chip } from "@/components/partner";
import { BookingProgress } from "@/components/partner/booking-actions";
import { pkr } from "@/lib/cn";
import { bookingById, bookingStatusLabel } from "@/lib/mock-partner";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  return { title: `Booking #${(await params).id} · Partner workspace · MEHFLIX` };
}

const reachedFor = { accepted: 1, paid: 2, completed: 3 } as const;

export default async function BookingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const b = bookingById((await params).id);
  if (!b) notFound();
  return (
    <div className="relative">
      <Chip className="mb-4 sm:hidden">{bookingStatusLabel[b.status]}</Chip>
      <PageHeader
        crumbs={[{ label: "Bookings", href: "/partner/bookings" }, { label: `#${b.id}` }]}
        title={`Booking #${b.id}`}
        subtitle={`${b.event} · ${b.date} 2027`}
        className="mb-6 sm:mb-8"
      />
      <BookingProgress reached={reachedFor[b.status]} bookingId={b.id} whatsapp={b.mobile} />

      <div className="mt-5 grid items-stretch gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card title="Event and payment">
          <div className="flex flex-col gap-3">
            <BoxField label="Venue">{b.venue}</BoxField>
            <BoxField label="Quote total">{pkr(b.total)}</BoxField>
            <BoxField label="Protected advance paid">{b.advance ? pkr(b.advance) : "Not paid yet"}</BoxField>
          </div>
        </Card>
        <Card title="Client contact" className="flex flex-col" bodyClassName="flex flex-1 flex-col">
          <div className="flex flex-col gap-3">
            <BoxField label={b.client}>{b.company}</BoxField>
            <BoxField label="Mobile">
              <a href={`tel:${b.mobile.replace(/\s/g, "")}`} className="underline-offset-4 hover:underline">
                {b.mobile}
              </a>
            </BoxField>
          </div>
          <a
            href={`https://wa.me/${b.mobile.replace(/\D/g, "")}`}
            target="_blank"
            rel="noreferrer"
            className="mt-14 hidden min-h-11 w-60 items-center justify-center rounded-ctl border-[1.5px] border-ink bg-white px-6 text-sm font-bold hover:bg-paper sm:inline-flex"
          >
            Chat on WhatsApp
          </a>
        </Card>
      </div>

      <StateStrip empty="No bookings information yet" error="Couldn’t load bookings" />
    </div>
  );
}
