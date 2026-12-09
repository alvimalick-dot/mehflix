import Link from "next/link";
import { BoxField, ButtonLink, Card, PageHeader, StatCard, StateStrip } from "@/components/ui";
import { BarChart } from "@/components/ui/production";
import { Chip } from "@/components/partner";
import { partner, partnerMonths, partnerStats } from "@/lib/mock-partner";

export const metadata = { title: "Dashboard · Partner workspace · MEHFLIX" };

const pad = (n: number) => String(n).padStart(2, "0");

export default function PartnerDashboard() {
  return (
    <>
      <Chip className="mb-4 sm:hidden">Partner workspace</Chip>
      <PageHeader
        crumbs={[{ label: "Dashboard" }, { label: "Partner" }]}
        title={partner.name}
        subtitle={
          <>
            <span className="sm:hidden">Here’s what needs your attention this week.</span>
            <span className="hidden sm:inline">
              {partner.today} · {partner.city}
            </span>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-2 sm:gap-4 lg:grid-cols-4">
        <StatCard inverted label="New requests" value={pad(partnerStats.newRequests)} />
        <StatCard label="Pending quotes" value={pad(partnerStats.pendingQuotes)} />
        <StatCard label="Upcoming events" value={pad(partnerStats.upcomingEvents)} />
        <StatCard label="Avg. response time" value={partnerStats.avgResponse} />
      </div>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[1.9fr_1fr]">
        <Card title="Requests and awarded bookings" className="hidden sm:block">
          <BarChart data={partnerMonths} series={["Requests", "Bookings"]} height={280} />
        </Card>

        <Card title="Listing and subscription" className="max-sm:[&>div:first-child]:hidden max-sm:border-0 max-sm:bg-transparent" bodyClassName="max-sm:p-0">
          <div className="flex flex-col gap-3">
            <BoxField label="Business listing" className="hidden sm:block">
              <span aria-hidden>✓</span> Verified
            </BoxField>
            <Link href="/partner/subscription" className="block">
              <BoxField label="Subscription" className="hover:border-ink">
                {partner.plan}
                <span className="sm:hidden"> · Explore paid tools</span>
              </BoxField>
            </Link>
            <Link href="/partner/bookings/MF-204" className="block">
              <BoxField label="Next event" className="hover:border-ink">
                Brand Futures 2027 · 18 February
              </BoxField>
            </Link>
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
