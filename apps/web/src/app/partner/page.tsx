import Link from "next/link";
import { EmptyState, PageHeader, StatCard } from "@/components/ui";
import { LoadError } from "@/components/partner/load-error";
import { getVendorDashboard, loadOrError } from "@/lib/api/vendor-portal";

export const metadata = { title: "Dashboard · Partner workspace · MEHFLIX" };

export default async function PartnerDashboard() {
  const result = await loadOrError(getVendorDashboard);
  if (!result.ok) {
    return (
      <>
        <PageHeader crumbs={[{ label: "Dashboard" }, { label: "Partner" }]} title="Vendor dashboard" />
        <LoadError message={result.error} />
        <Link href="/partner/onboarding" className="mt-4 inline-flex min-h-11 items-center font-bold underline underline-offset-4">
          Set up your vendor profile
        </Link>
      </>
    );
  }
  return (
    <>
          <PageHeader
            crumbs={[{ label: "Dashboard" }, { label: "Partner" }]}
            title={result.data.profile.businessName}
            subtitle={`${result.data.profile.category.name} · ${result.data.profile.city.name}`}
          />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <StatCard inverted label="New Mehflix requests" value={result.data.newRequests} />
            <StatCard label="Upcoming bookings" value={result.data.upcomingBookings} />
            <StatCard label="Verification" value={result.data.profile.verificationStatus.replaceAll("_", " ")} />
            <StatCard
              label="Mehflix commission"
              value={result.data.profile.commissionBps === null ? "Not set yet" : `${result.data.profile.commissionBps / 100}%`}
            />
          </div>
          {result.data.profile.verificationStatus === "approved" && result.data.profile.commissionBps === null && (
            <p role="status" className="mt-4 border-l-[3px] border-warning bg-white px-3 py-2.5 text-sm">
              You're approved. The Mehflix team will agree your commission with you; customers will see your listing once it's set.
            </p>
          )}
          <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
            <section className="border border-line bg-white p-4">
              <h2 className="font-bold">Next event</h2>
              {result.data.nextBooking ? (
                <Link href={`/partner/bookings/${result.data.nextBooking.id}`} className="mt-3 block underline underline-offset-4">
                  {result.data.nextBooking.eventType?.name ?? "Event"} · {new Date(result.data.nextBooking.startsAt).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" })}
                </Link>
              ) : (
                <p className="mt-3 text-muted">No upcoming Mehflix bookings.</p>
              )}
            </section>
            <section className="border border-line bg-white p-4">
              <h2 className="font-bold">Profile completeness</h2>
              <ul className="mt-3 space-y-2 text-sm">
                <li>{result.data.checklist.photos ? "✓" : "○"} Photos added</li>
                <li>{result.data.checklist.pricedPackages ? "✓" : "○"} Packages with prices added</li>
                <li>{result.data.checklist.calendarUpdated ? "✓" : "○"} Calendar updated in the last 30 days</li>
                <li>{result.data.checklist.verified ? "✓" : "○"} Verification approved</li>
              </ul>
              <Link href="/partner/listing" className="mt-4 inline-flex min-h-11 items-center font-bold underline underline-offset-4">Edit listing</Link>
            </section>
          </div>
          {result.data.newRequests === 0 && result.data.upcomingBookings === 0 && (
            <EmptyState className="mt-5" title="No new activity" body="The Mehflix team will send new event requests here." />
          )}
    </>
  );
}
