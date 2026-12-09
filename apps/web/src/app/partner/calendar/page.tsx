import { redirect } from "next/navigation";
import { StateStrip } from "@/components/ui";
import { DataSourceBadge } from "@/components/ui/data-source";
import { Availability } from "@/components/partner/availability";
import { load } from "@/lib/api/load";
import { demoCalendarView, getCalendar } from "@/lib/api/partner";

export const metadata = { title: "Availability · Partner workspace · MEHFLIX" };

export default async function CalendarPage() {
  const loaded = await load(getCalendar, demoCalendarView, { needsAuth: true });
  if (!loaded.data) redirect("/partner/onboarding");
  const c = loaded.data;
  return (
    <>
      <DataSourceBadge loaded={loaded} />
      <Availability live={loaded.source === "api"} vendorId={c.vendorId} start={c.start} booked={c.booked} blocked={c.blocked} />
      <StateStrip empty="No calendar information yet" error="Couldn’t load calendar" />
    </>
  );
}
