import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/ui";
import { LoadError } from "@/components/partner/load-error";
import { getManagedVendorBookings, loadOrError } from "@/lib/api/vendor-portal";

export const metadata = { title: "Mehflix bookings · Partner workspace · MEHFLIX" };

const money = (minor: string | null) =>
  minor === null ? "Not recorded" : `PKR ${Math.round(Number(minor) / 100).toLocaleString("en-PK")}`;

export default async function BookingsPage() {
  const result = await loadOrError(getManagedVendorBookings);
  if (!result.ok) {
    return (
      <>
        <PageHeader crumbs={[{ label: "Bookings" }, { label: "Partner" }]} title="Mehflix bookings" />
        <LoadError message={result.error} />
      </>
    );
  }
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Bookings" }, { label: "Partner" }]}
        title="Mehflix bookings"
        subtitle="Your event bookings are coordinated and managed by the Mehflix team."
      />
      {result.data.length === 0 ? (
        <EmptyState title="No Mehflix bookings yet" body="Confirmed bookings from the Mehflix team will appear here." />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {result.data.map((booking) => (
            <li key={booking.id}>
              <Link href={`/partner/bookings/${booking.id}`} className="block h-full border border-line bg-white p-4 hover:border-ink">
                <p className="font-bold">{booking.eventType?.name ?? "Event"} · {booking.package?.name ?? "Service"}</p>
                <p className="mt-1 text-sm text-muted">
                  {new Date(booking.startsAt).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" })}
                  {booking.city ? ` · ${booking.city}` : ""}
                  {booking.guestCount ? ` · ${booking.guestCount} guests` : ""}
                </p>
                <p className="mt-3 text-sm">Your payout: {money(booking.vendorCostMinor)} · {booking.status}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
