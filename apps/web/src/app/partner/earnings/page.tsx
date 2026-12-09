import { Card, PageHeader, StatCard, StateStrip } from "@/components/ui";
import { BarChart } from "@/components/ui/production";
import { DataSourceBadge } from "@/components/ui/data-source";
import { load } from "@/lib/api/load";
import { demoEarningsView, getEarnings } from "@/lib/api/partner";
import { pkr } from "@/lib/cn";

export const metadata = { title: "Earnings · Partner workspace · MEHFLIX" };

export default async function EarningsPage() {
  const loaded = await load(getEarnings, demoEarningsView, { needsAuth: true });
  const earnings = loaded.data;
  return (
    <>
      <DataSourceBadge loaded={loaded} />
      <PageHeader
        crumbs={[{ label: "Earnings" }, { label: "Partner" }]}
        title="Earnings overview"
        subtitle={`${earnings.period} · All bookings`}
      />
      <div className="grid grid-cols-2 gap-2 sm:gap-4 lg:grid-cols-4 [&_.font-display]:text-[1.6rem] sm:[&_.font-display]:text-[2rem]">
        <StatCard inverted label="Booked" value={pkr(earnings.booked)} />
        <StatCard label="Advances paid" value={pkr(earnings.advancesPaid)} />
        <StatCard label="Outstanding" value={pkr(earnings.outstanding)} />
        <StatCard label="Paid advances" value={String(earnings.paidAdvances).padStart(2, "0")} />
      </div>
      <Card title="Booking value and advances" className="mt-5">
        <BarChart data={earnings.months} series={["Booking value", "Advances"]} height={300} />
        <p className="mt-3 text-xs text-muted">Monthly totals in PKR thousands.</p>
      </Card>
      <StateStrip empty="No earnings information yet" error="Couldn’t load earnings" />
    </>
  );
}
