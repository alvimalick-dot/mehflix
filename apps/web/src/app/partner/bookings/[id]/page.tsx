import { notFound } from "next/navigation";
import { BoxField, Card, PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { Chip } from "@/components/partner";
import { BookingProgress } from "@/components/partner/booking-actions";
import { isApiId, loadBooking } from "@/lib/api/partner";
import { pkr } from "@/lib/cn";
import { bookingStatusLabel } from "@/lib/partner-ui";

const ref = (id: string) => (isApiId(id) ? id.slice(0, 8).toUpperCase() : id);

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  return { title: `Booking #${ref((await params).id)} · Partner workspace · MEHFLIX` };
}

export default async function BookingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const loaded = await loadBooking(id);
  if (!loaded.ok) {
    return (
      <>
        <PageHeader crumbs={[{ label: "Bookings", href: "/partner/bookings" }, { label: `#${ref(id)}` }]} title={`Booking #${ref(id)}`} />
        <LoadError message={loaded.message} retryHref={`/partner/bookings/${id}`} />
      </>
    );
  }
  if (!loaded.data) notFound();
  const b = loaded.data;
  return (
    <>
    <div className="relative">
      <Chip className="mb-4 sm:hidden">{bookingStatusLabel[b.status]}</Chip>
      <PageHeader
        crumbs={[{ label: "Bookings", href: "/partner/bookings" }, { label: `#${ref(b.id)}` }]}
        title={`Booking #${ref(b.id)}`}
        subtitle={`${b.event} · ${b.date}${b.isoDate ? ` ${b.isoDate.slice(0, 4)}` : ""}`}
        className="mb-6 sm:mb-8"
      />
      <BookingProgress status={b.status} bookingId={b.id} whatsapp={b.mobile} />

      <div className="mt-5 grid items-stretch gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card title="Event and payment">
          <div className="flex flex-col gap-3">
            <BoxField label="Venue">{b.venue || b.city || "Not provided yet"}</BoxField>
            <BoxField label="Quote total">{pkr(b.total)}</BoxField>
            <BoxField label="Protected advance paid">{b.advance ? pkr(b.advance) : "Not paid yet"}</BoxField>
          </div>
        </Card>
        <Card title="Client contact" className="flex flex-col" bodyClassName="flex flex-1 flex-col">
          <div className="flex flex-col gap-3">
            <BoxField label={b.client ?? "Client"}>{b.company ?? (b.client ? "Private client" : "Contact details aren’t shared yet")}</BoxField>
            <BoxField label="Mobile">
              {b.mobile ? (
                <a href={`tel:${b.mobile.replace(/\s/g, "")}`} className="underline-offset-4 hover:underline">
                  {b.mobile}
                </a>
              ) : (
                "Not shared yet"
              )}
            </BoxField>
          </div>
          {b.mobile && (
            <a
              href={`https://wa.me/${b.mobile.replace(/\D/g, "")}`}
              target="_blank"
              rel="noreferrer"
              className="mt-14 hidden min-h-11 w-60 items-center justify-center rounded-ctl border-[1.5px] border-ink bg-white px-6 text-sm font-bold hover:bg-paper sm:inline-flex"
            >
              Chat on WhatsApp
            </a>
          )}
        </Card>
      </div>

    </div>
    </>
  );
}
