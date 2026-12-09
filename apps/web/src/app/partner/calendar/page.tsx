import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { Availability } from "@/components/partner/availability";
import { loadOrError } from "@/lib/api/load";
import { getCalendar } from "@/lib/api/partner";

export const metadata = { title: "Availability · Partner workspace · MEHFLIX" };

export default async function CalendarPage() {
  const loaded = await loadOrError(getCalendar, { signInNext: "/partner/calendar" });
  if (!loaded.ok) {
    return (
      <>
        <PageHeader crumbs={[{ label: "Availability" }, { label: "Partner" }]} title="Availability" />
        <LoadError message={loaded.message} retryHref="/partner/calendar" />
      </>
    );
  }
  if (!loaded.data) redirect("/partner/onboarding");
  const c = loaded.data;
  return <Availability vendorId={c.vendorId} start={c.start} booked={c.booked} blocked={c.blocked} />;
}
