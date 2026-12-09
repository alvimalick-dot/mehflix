import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { DataTable, type TableRow } from "@/components/admin/data-table";
import { getAuditLog } from "@/lib/api/admin";
import { loadOrError } from "@/lib/api/load";

export const metadata = { title: "Audit log · MEHFLIX admin" };

const PAGE_SIZE = 20;

export default async function AuditLogPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = Math.max(1, Number.parseInt((await searchParams).page ?? "1", 10) || 1);
  const loaded = await loadOrError(() => getAuditLog(page, PAGE_SIZE), { signInNext: "/admin/audit" });
  if (!loaded.ok) {
    return (
      <div>
        <PageHeader crumbs={[{ label: "Audit log", href: "/admin/audit" }, { label: "Operations" }]} title="Audit log" />
        <LoadError message={loaded.message} retryHref="/admin/audit" />
      </div>
    );
  }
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
        pagination={{ page, pageCount: Math.ceil(total / PAGE_SIZE), pageSize: PAGE_SIZE, basePath: "/admin/audit" }}
        bulkActions={[
          {
            label: "Export selected",
            done: "Exported",
            unavailable: "Not available yet: the API has no audit export endpoint.",
          },
        ]}
      />
    </div>
  );
}
