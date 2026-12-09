import Link from "next/link";
import { PageHeader, StateStrip } from "@/components/ui";
import { DataSourceBadge } from "@/components/ui/data-source";
import { DataTable, type TableRow } from "@/components/admin/data-table";
import { getVerificationQueue } from "@/lib/api/admin";
import { load } from "@/lib/api/load";
import { verifications } from "@/lib/mock-admin";

export const metadata = { title: "Verification queue · MEHFLIX admin" };

const NO_ENDPOINT = "Not available yet: the API has no endpoint for assigning or escalating applications.";

export default async function VerificationQueuePage() {
  const loaded = await load(getVerificationQueue, () => ({ items: verifications, total: 24, page: 1, pageSize: verifications.length }), {
    needsAuth: true,
  });
  const live = loaded.source === "api";
  const { items, total } = loaded.data;

  const rows: TableRow[] = items.map((v) => ({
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
      <DataSourceBadge loaded={loaded} />
      <PageHeader
        crumbs={[{ label: "Verification", href: "/admin/verification" }, { label: "Operations" }]}
        title="Verification queue"
        subtitle={`${total} pending application${total === 1 ? "" : "s"} · Review SLA: 48 hours`}
      />
      <DataTable
        title="Verification applications"
        columns={["Vendor", "City", "Category", "SLA left", "Flag", "Status"]}
        rows={rows}
        total={total}
        noun="applications"
        bulkActions={[
          { label: "Assign to me", done: "Assigned to Sana Noor", unavailable: live ? NO_ENDPOINT : undefined },
          { label: "Escalate", done: "Escalated", unavailable: live ? NO_ENDPOINT : undefined },
        ]}
      />
      <StateStrip empty="No records to display" error="Couldn't load verification" emptyAction="Clear filters" />
    </div>
  );
}
