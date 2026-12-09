import Link from "next/link";
import { PageHeader, StateStrip } from "@/components/ui";
import { DataTable, type TableRow } from "@/components/admin/data-table";
import { verifications } from "@/lib/mock-admin";

export const metadata = { title: "Verification queue · MEHFLIX admin" };

export default function VerificationQueuePage() {
  const rows: TableRow[] = verifications.map((v) => ({
    id: v.id,
    label: v.vendor,
    filter: v.status,
    sort: v.slaMinutes,
    cells: [
      <Link key="v" href={`/admin/verification/${v.id}`} className="hover:underline">
        {v.vendor}
      </Link>,
      v.city,
      v.category,
      <span key="s" className={v.overdue ? "text-error" : undefined}>
        {v.slaLeft}
      </span>,
      <span key="f" className={v.flag ? "text-error" : undefined}>
        {v.flag ? (
          <>
            <span aria-hidden>⚑ </span>
            {v.flag}
          </>
        ) : (
          "None"
        )}
      </span>,
      v.status,
    ],
  }));

  return (
    <div>
      <PageHeader
        crumbs={[{ label: "Verification", href: "/admin/verification" }, { label: "Operations" }]}
        title="Verification queue"
        subtitle="24 pending applications · Review SLA: 48 hours"
      />
      <DataTable
        title="Verification applications"
        columns={["Vendor", "City", "Category", "SLA left", "Flag", "Status"]}
        rows={rows}
        total={24}
        noun="applications"
        bulkActions={[
          { label: "Assign to me", done: "Assigned to Sana Noor" },
          { label: "Escalate", done: "Escalated" },
        ]}
      />
      <StateStrip empty="No records to display" error="Couldn't load verification" emptyAction="Clear filters" />
    </div>
  );
}
