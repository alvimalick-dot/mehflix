import { PageHeader, StateStrip } from "@/components/ui";
import { DataTable, type TableRow } from "@/components/admin/data-table";
import { accounts } from "@/lib/mock-admin";

export const metadata = { title: "People and companies · MEHFLIX admin" };

const tierText = { listed: "Listed", verified: "Verified", trusted: "Trusted" } as const;

export default function PeoplePage() {
  const rows: TableRow[] = accounts.map((a) => ({
    id: a.id,
    label: a.name,
    filter: a.type,
    sort: a.name,
    cells: [
      a.name,
      a.type,
      a.city,
      a.tier ? tierText[a.tier] : <span className="text-muted">Not applicable</span>,
      <span key="s" className="inline-flex items-center gap-2">
        <span aria-hidden className={a.status === "Active" ? "h-2 w-2 rounded-full bg-success" : "h-2 w-2 rounded-full bg-error"} />
        {a.status}
      </span>,
    ],
  }));

  return (
    <div>
      <PageHeader
        crumbs={[{ label: "People & companies", href: "/admin/people" }, { label: "Operations" }]}
        title="People and companies"
        subtitle="Manage access, trust tiers and operational status."
      />
      <DataTable
        title="Accounts · Vendors / Customers / Companies"
        columns={["Account", "Type", "City", "Trust tier", "Status"]}
        rows={rows}
        total={15}
        noun="accounts"
        footerActions
        bulkActions={[
          { label: "Suspend selected", done: "Suspended" },
          { label: "Reinstate selected", done: "Reinstated" },
          { label: "Change trust tier", done: "Trust tier review opened for", tone: "primary" },
        ]}
      />
      <StateStrip empty="No records to display" error="Couldn't load people & companies" emptyAction="Clear filters" />
    </div>
  );
}
