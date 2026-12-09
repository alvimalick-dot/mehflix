import { PageHeader, StateStrip } from "@/components/ui";
import { DataSourceBadge } from "@/components/ui/data-source";
import { DataTable, type TableRow } from "@/components/admin/data-table";
import { getAuditLog } from "@/lib/api/admin";
import { load } from "@/lib/api/load";
import { auditLog } from "@/lib/mock-admin";

export const metadata = { title: "Audit log · MEHFLIX admin" };

const PAGE_SIZE = 20;

export default async function AuditLogPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = Math.max(1, Number.parseInt((await searchParams).page ?? "1", 10) || 1);
  const loaded = await load(
    () => getAuditLog(page, PAGE_SIZE),
    () => ({ items: auditLog, total: 15, page: 1, pageSize: PAGE_SIZE }),
    { needsAuth: true },
  );
  const live = loaded.source === "api";
  const { items, total } = loaded.data;

  const rows: TableRow[] = items.map((l, i) => ({
    id: l.id,
    label: `${l.actor}, ${l.action}`,
    filter: l.actor,
    sort: items.length - i,
    cells: [l.actor, l.action, l.target, <time key="t">{l.time}</time>],
  }));

  return (
    <div>
      <DataSourceBadge loaded={loaded} />
      <PageHeader
        crumbs={[{ label: "Audit log", href: "/admin/audit" }, { label: "Operations" }]}
        title="Audit log"
        subtitle="Administrative changes · Most recent first"
      />
      <DataTable
        title="Activity history"
        columns={["Actor", "Action", "Target", "Time · PKT"]}
        rows={rows}
        total={total}
        noun="entries"
        pagination={live ? { page, pageCount: Math.ceil(total / PAGE_SIZE), pageSize: PAGE_SIZE, basePath: "/admin/audit" } : undefined}
        bulkActions={[
          {
            label: "Export selected",
            done: "Exported",
            unavailable: live ? "Not available yet: the API has no audit export endpoint." : undefined,
          },
        ]}
      />
      <StateStrip empty="No records to display" error="Couldn't load audit log" emptyAction="Clear filters" />
    </div>
  );
}
