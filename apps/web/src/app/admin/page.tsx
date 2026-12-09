import { Card, PageHeader, StatCard, StateStrip } from "@/components/ui";
import { BarChart } from "@/components/ui/production";
import { DataSourceBadge } from "@/components/ui/data-source";
import { getDashboard } from "@/lib/api/admin";
import { load } from "@/lib/api/load";
import { adminStats, supplyByCity } from "@/lib/mock-admin";
import { months } from "@/lib/mock";

export const metadata = { title: "Marketplace overview · MEHFLIX admin" };

const demoStat = (label: string) => adminStats.find((s) => s.label === label)?.value ?? 0;

export default async function AdminDashboardPage() {
  // Vendor totals and supply come from the admin vendor list; events, bookings and the
  // requests-vs-bookings chart have no admin endpoint yet and stay on demo data.
  const loaded = await load(
    getDashboard,
    () => ({
      activeVendors: demoStat("Active vendors"),
      openVerifications: demoStat("Open verifications"),
      supplyByCity,
    }),
    { needsAuth: true },
  );
  const d = loaded.data;
  const stats = [
    { label: "Active vendors", value: d.activeVendors, inverted: true },
    { label: "Active events", value: demoStat("Active events"), demo: loaded.source === "api" },
    { label: "Bookings", value: demoStat("Bookings"), demo: loaded.source === "api" },
    { label: "Open verifications", value: d.openVerifications },
  ];

  return (
    <div>
      <DataSourceBadge loaded={loaded} />
      {loaded.source === "api" && (
        <DataSourceBadge loaded={{ source: "demo", reason: "Active events, bookings and the chart have no admin endpoint yet" }} />
      )}
      <PageHeader
        crumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Operations" }]}
        title="Marketplace overview"
        subtitle="January–February 2027 · Pakistan"
      />

      <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-label="Marketplace totals">
        {stats.map((s) => (
          <li key={s.label}>
            <StatCard
              label={s.label}
              value={s.value.toLocaleString("en-PK")}
              inverted={s.inverted}
              note={s.demo ? "Demo figure" : undefined}
            />
          </li>
        ))}
      </ul>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.45fr_1fr]">
        <Card title="Requests vs bookings">
          <BarChart data={months} height={300} />
        </Card>
        <Card title="Supply by city and category">
          {d.supplyByCity.length === 0 ? (
            <p className="text-sm text-muted">No approved vendors yet.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {d.supplyByCity.map((c) => (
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
          )}
        </Card>
      </div>

      <StateStrip empty="No records to display" error="Couldn't load dashboard" emptyAction="Clear filters" />
    </div>
  );
}
