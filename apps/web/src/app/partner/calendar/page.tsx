import { EmptyState } from "@/components/ui";
import { LoadError } from "@/components/partner/load-error";
import { Availability } from "@/components/partner/availability";
import { getVendorCalendar, loadOrError } from "@/lib/api/vendor-portal";

export const metadata = { title: "Availability · Partner workspace · MEHFLIX" };

export default async function CalendarPage() {
  const result = await loadOrError(getVendorCalendar);
  if (!result.ok) return <LoadError message={result.error} />;
  return (
    <>
      <Availability live vendorId={result.data.vendorId} start={result.data.start} booked={result.data.booked} blocked={result.data.blocked} />
      {result.data.booked.length === 0 && result.data.blocked.length === 0 && (
        <EmptyState className="mt-5" title="Calendar is clear" body="Mark the dates you are unavailable. Mehflix bookings will appear automatically." />
      )}
    </>
  );
}
