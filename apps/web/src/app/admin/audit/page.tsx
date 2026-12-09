import { PageHeader, StateStrip } from "@/components/ui";
import { DataTable, type TableRow } from "@/components/admin/data-table";
import { auditLog } from "@/lib/mock-admin";

export const metadata = { title: "Audit log · MEHFLIX admin" };

export default function AuditLogPage() {
  const rows: TableRow[] = auditLog.map((l, i) => ({
    id: l.id,
    label: `${l.actor}, ${l.action}`,
    filter: l.actor,
    sort: auditLog.length - i,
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
        total={15}
        noun="entries"
        bulkActions={[{ label: "Export selected", done: "Exported" }]}
      />
      <StateStrip empty="No records to display" error="Couldn't load audit log" emptyAction="Clear filters" />
    </div>
  );
}
