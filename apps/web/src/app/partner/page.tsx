import Link from "next/link";
import { redirect } from "next/navigation";
import { BoxField, ButtonLink, Card, PageHeader, StatCard, StateStrip } from "@/components/ui";
import { BarChart } from "@/components/ui/production";
import { DataSourceBadge } from "@/components/ui/data-source";
import { Chip } from "@/components/partner";
import { load } from "@/lib/api/load";
import { demoDashboard, getDashboard } from "@/lib/api/partner";

export const metadata = { title: "Dashboard · Partner workspace · MEHFLIX" };

const pad = (n: number) => String(n).padStart(2, "0");

export default async function PartnerDashboard() {
  const loaded = await load(getDashboard, demoDashboard, { needsAuth: true });
  // Signed in but no vendor profile yet: start onboarding.
  if (!loaded.data) redirect("/partner/onboarding");
  const d = loaded.data;
  return (
    <>
      <DataSourceBadge loaded={loaded} />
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
        <StatCard label="Avg. response time" value={d.stats.avgResponse} />
      </div>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[1.9fr_1fr]">
        <Card title="Requests and awarded bookings" className="hidden sm:block">
          <BarChart data={d.months} series={["Requests", "Bookings"]} height={280} />
        </Card>

        <Card title="Listing and subscription" className="max-sm:[&>div:first-child]:hidden max-sm:border-0 max-sm:bg-transparent" bodyClassName="max-sm:p-0">
          <div className="flex flex-col gap-3">
            <BoxField label="Business listing" className="hidden sm:block">
              {d.listing === "Verified" && <span aria-hidden>✓ </span>}
              {d.listing}
            </BoxField>
            <Link href="/partner/subscription" className="block">
              <BoxField label="Subscription" className="hover:border-ink">
                {d.plan}
                <span className="sm:hidden"> · Explore paid tools</span>
              </BoxField>
            </Link>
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
          <div className="mt-14 hidden sm:block">
            <ButtonLink href="/partner/subscription" className="px-9">
              Explore paid tools
            </ButtonLink>
          </div>
        </Card>
      </div>

      <StateStrip empty="No dashboard information yet" error="Couldn’t load dashboard" />
    </>
  );
}
