import { Card, PageHeader, StatCard, StateStrip } from "@/components/ui";
import { BarChart } from "@/components/ui/production";
import { adminStats, supplyByCity } from "@/lib/mock-admin";
import { months } from "@/lib/mock";

export const metadata = { title: "Marketplace overview · MEHFLIX admin" };

export default function AdminDashboardPage() {
  return (
    <div>
      <PageHeader
        crumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Operations" }]}
        title="Marketplace overview"
        subtitle="January–February 2027 · Pakistan"
      />

      <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-label="Marketplace totals">
        {adminStats.map((s) => (
          <li key={s.label}>
            <StatCard label={s.label} value={s.value.toLocaleString("en-PK")} inverted={s.inverted} />
          </li>
        ))}
      </ul>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.45fr_1fr]">
        <Card title="Requests vs bookings">
          <BarChart data={months} height={300} />
        </Card>
        <Card title="Supply by city and category">
          <ul className="flex flex-col gap-3">
            {supplyByCity.map((c) => (
              <li key={c.city} className="border border-line px-3 py-2.5">
                <div className="text-xs font-bold text-muted tnum">
                  {c.city} · {c.vendors} vendors
                </div>
                <div className="mt-0.5 text-[15px] tnum">
                  {c.lead} <span aria-hidden>·</span> {c.leadCount} vendors
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <StateStrip empty="No records to display" error="Couldn't load dashboard" emptyAction="Clear filters" />
    </div>
  );
}
