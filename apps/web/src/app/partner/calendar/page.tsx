import { StateStrip } from "@/components/ui";
import { Availability } from "@/components/partner/availability";

export const metadata = { title: "Availability · Partner workspace · MEHFLIX" };

export default function CalendarPage() {
  return (
    <>
      <Availability />
      <StateStrip empty="No calendar information yet" error="Couldn’t load calendar" />
    </>
  );
}
