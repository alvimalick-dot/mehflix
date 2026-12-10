import Link from "next/link";
import { notFound } from "next/navigation";
import { EmptyState, PageHeader } from "@/components/ui";
import { LoadError } from "@/components/partner/load-error";
import { getManagedVendorBookings, loadOrError } from "@/lib/api/vendor-portal";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  return { title: `Mehflix booking · ${(await params).id.slice(0, 8)} · MEHFLIX` };
}

export default async function BookingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await loadOrError(getManagedVendorBookings);
  if (!result.ok) return <LoadError message={result.error} />;
  const booking = result.data.find((entry) => entry.id === id);
  if (!booking) notFound();
  const pkr = (minor: string | null) => (minor === null ? "Not recorded" : `PKR ${Math.round(Number(minor) / 100).toLocaleString("en-PK")}`);
  const money = pkr(booking.vendorCostMinor);
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Bookings", href: "/partner/bookings" }, { label: "Booking details" }]}
        title={booking.eventType?.name ?? "Event booking"}
        subtitle={`${new Date(booking.startsAt).toLocaleString("en-PK", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Karachi" })} · ${booking.city ?? "Location to be confirmed"}`}
      />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section className="border border-line bg-white p-4">
          <h2 className="font-bold">Event information</h2>
          <dl className="mt-3 grid gap-3 sm:grid-cols-2">
            <div><dt className="text-sm text-muted">Customer</dt><dd>{booking.customerFirstName ?? "Customer"}</dd></div>
            <div><dt className="text-sm text-muted">Guests</dt><dd>{booking.guestCount ?? "Not specified"}</dd></div>
            <div><dt className="text-sm text-muted">Package</dt><dd>{booking.package?.name ?? "Service"}</dd></div>
            <div><dt className="text-sm text-muted">Status</dt><dd className="capitalize">{booking.status}</dd></div>
            {booking.priceMinor !== null && (
              <>
                <div><dt className="text-sm text-muted">Booking price</dt><dd>{pkr(booking.priceMinor)}</dd></div>
                <div><dt className="text-sm text-muted">Mehflix commission</dt><dd>{pkr(booking.commissionMinor)}</dd></div>
              </>
            )}
            <div><dt className="text-sm text-muted">Your payout</dt><dd className="font-bold">{money}</dd></div>
          </dl>
        </section>
        <section className="border border-line bg-white p-4">
          <h2 className="font-bold">Mehflix event manager</h2>
          {booking.eventManager ? (
            <div className="mt-3 space-y-2">
              <p>{booking.eventManager.name ?? "Assigned event manager"}</p>
              {booking.eventManager.phone && (
                <a href={`tel:${booking.eventManager.phone}`} className="inline-flex min-h-11 items-center underline underline-offset-4">
                  {booking.eventManager.phone}
                </a>
              )}
            </div>
          ) : (
            <p className="mt-3 text-muted">An event manager has not been assigned yet.</p>
          )}
        </section>
      </div>
      <p className="mt-5 text-sm text-muted">Customer contact details and the customer price are kept private by Mehflix.</p>
      <Link href="/partner/call-sheets" className="mt-5 inline-flex min-h-11 items-center font-bold underline underline-offset-4">
        View call sheets
      </Link>
      <EmptyState className="mt-5" title="Managed by Mehflix" body="Contact the event manager above for event-day coordination. Vendors do not contact customers directly." />
    </>
  );
}
