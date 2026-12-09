import Link from "next/link";
import { redirect } from "next/navigation";
import { BoxField, Card, PageHeader, StatCard } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { BarChart } from "@/components/ui/production";
import { Chip } from "@/components/partner";
import { loadOrError } from "@/lib/api/load";
import { getDashboard } from "@/lib/api/partner";

export const metadata = { title: "Dashboard · Partner workspace · MEHFLIX" };

const pad = (n: number) => String(n).padStart(2, "0");

export default async function PartnerDashboard() {
  const loaded = await loadOrError(getDashboard, { signInNext: "/partner" });
  if (!loaded.ok) {
    return (
      <>
        <PageHeader crumbs={[{ label: "Dashboard" }, { label: "Partner" }]} title="Dashboard" />
        <LoadError message={loaded.message} retryHref="/partner" />
      </>
    );
  }
  // Signed in but no vendor profile yet: start onboarding.
  if (!loaded.data) redirect("/partner/onboarding");
  const d = loaded.data;
  return (
    <>
      <Chip className="mb-4 sm:hidden">Partner workspace</Chip>
      <PageHeader
        crumbs={[{ label: "Dashboard" }, { label: "Partner" }]}
        title={d.name}
        subtitle={
          <>
            <span className="sm:hidden">Here’s what needs your attention this week.</span>
            <span className="hidden sm:inline">
              {d.today}
              {d.city && ` · ${d.city}`}
            </span>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-2 sm:gap-4 lg:grid-cols-4">
        <StatCard inverted label="New requests" value={pad(d.stats.newRequests)} />
        <StatCard label="Pending quotes" value={pad(d.stats.pendingQuotes)} />
        <StatCard label="Upcoming events" value={pad(d.stats.upcomingEvents)} />
        <StatCard label="Booking requests" value={pad(d.stats.bookingRequests)} />
      </div>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[1.9fr_1fr]">
        <Card title="Requests and awarded bookings" className="hidden sm:block">
          <BarChart data={d.months} series={["Requests", "Bookings"]} height={280} />
        </Card>

        <Card title="Listing" className="max-sm:[&>div:first-child]:hidden max-sm:border-0 max-sm:bg-transparent" bodyClassName="max-sm:p-0">
          <div className="flex flex-col gap-3">
            <BoxField label="Business listing" className="hidden sm:block">
              {d.listing === "Verified" && <span aria-hidden>✓ </span>}
              {d.listing}
            </BoxField>
            {d.nextEvent ? (
              <Link href={`/partner/bookings/${d.nextEvent.id}`} className="block">
                <BoxField label="Next event" className="hover:border-ink">
                  {d.nextEvent.label}
                </BoxField>
              </Link>
            ) : (
              <BoxField label="Next event">No upcoming events</BoxField>
            )}
          </div>
        </Card>
      </div>

    </>
  );
}
