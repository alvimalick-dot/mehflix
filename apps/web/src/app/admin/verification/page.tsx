import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { DataTable, type TableRow } from "@/components/admin/data-table";
import { getVerificationQueue } from "@/lib/api/admin";
import { loadOrError } from "@/lib/api/load";

export const metadata = { title: "Verification queue · MEHFLIX admin" };

const NO_ENDPOINT = "Not available yet: the API has no endpoint for assigning or escalating applications.";

export default async function VerificationQueuePage() {
  const loaded = await loadOrError(getVerificationQueue, { signInNext: "/admin/verification" });
  if (!loaded.ok) {
    return (
      <div>
        <PageHeader crumbs={[{ label: "Verification", href: "/admin/verification" }, { label: "Operations" }]} title="Verification queue" />
        <LoadError message={loaded.message} retryHref="/admin/verification" />
      </div>
    );
  }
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
          { label: "Assign to me", done: "Assigned to you", unavailable: NO_ENDPOINT },
          { label: "Escalate", done: "Escalated", unavailable: NO_ENDPOINT },
        ]}
      />
    </div>
  );
}
