import { Card, PageHeader, StatCard } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { getDashboard } from "@/lib/api/admin";
import { loadOrError } from "@/lib/api/load";

export const metadata = { title: "Marketplace overview · MEHFLIX admin" };

export default async function AdminDashboardPage() {
  // Vendor totals and supply come from the admin vendor list; events and bookings have no admin endpoint yet.
  const loaded = await loadOrError(getDashboard, { signInNext: "/admin" });
  const header = (
    <PageHeader crumbs={[{ label: "Dashboard", href: "/admin" }, { label: "Operations" }]} title="Marketplace overview" subtitle="Pakistan" />
  );
  if (!loaded.ok) {
    return (
      <div>
        {header}
        <LoadError message={loaded.message} retryHref="/admin" />
      </div>
    );
  }
  const d = loaded.data;
  const stats = [
    { label: "Active vendors", value: d.activeVendors, inverted: true },
    { label: "Open verifications", value: d.openVerifications },
  ];

  return (
    <div>
      {header}

      <ul className="grid grid-cols-2 gap-4" aria-label="Marketplace totals">
        {stats.map((s) => (
          <li key={s.label}>
            <StatCard label={s.label} value={s.value.toLocaleString("en-PK")} inverted={s.inverted} />
          </li>
        ))}
      </ul>

      <Card title="Supply by city and category" className="mt-6">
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
  );
}
