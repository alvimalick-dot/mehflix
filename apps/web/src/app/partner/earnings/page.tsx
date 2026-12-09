import { EmptyState, PageHeader, StatCard } from "@/components/ui";
import { LoadError } from "@/components/partner/load-error";
import { getVendorEarnings, loadOrError } from "@/lib/api/vendor-portal";

export const metadata = { title: "Earnings · Partner workspace · MEHFLIX" };

const money = (minor: string) => `PKR ${Math.round(Number(minor) / 100).toLocaleString("en-PK")}`;

export default async function EarningsPage() {
  const result = await loadOrError(getVendorEarnings);
  if (!result.ok) {
    return (
      <>
        <PageHeader crumbs={[{ label: "Earnings" }, { label: "Partner" }]} title="Earnings overview" />
        <LoadError message={result.error} />
      </>
    );
  }
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Earnings" }, { label: "Partner" }]}
        title="Earnings overview"
        subtitle="Vendor costs managed through Mehflix."
      />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <StatCard inverted label="Owed by Mehflix · completed events" value={money(result.data.managedOwedMinor)} note={`${result.data.managedOwedBookings} completed plan booking(s)`} />
            <StatCard label="Upcoming · paid events" value={money(result.data.managedUpcomingMinor)} note={`${result.data.managedUpcomingBookings} upcoming plan booking(s)`} />
          </div>
          <p className="mt-5 border border-line bg-white p-4 text-sm">Payouts are handled by Mehflix after the event.</p>
          <details className="mt-5 border border-line bg-white p-4">
            <summary className="cursor-pointer font-bold">Legacy booking-payment totals</summary>
            <p className="mt-3 text-sm text-muted">These historical direct-booking payment amounts are separate from Mehflix-managed vendor costs.</p>
            <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
              <div><dt className="text-muted">Gross paid</dt><dd>{money(result.data.grossPaid)}</dd></div>
              <div><dt className="text-muted">Refunded</dt><dd>{money(result.data.refunded)}</dd></div>
              <div><dt className="text-muted">Net payments</dt><dd>{money(result.data.netPaid)}</dd></div>
            </dl>
          </details>
          {result.data.managedOwedBookings + result.data.managedUpcomingBookings === 0 && (
            <EmptyState className="mt-5" title="No managed earnings yet" body="Your Mehflix-managed event costs will be shown here." />
          )}
    </>
  );
}
