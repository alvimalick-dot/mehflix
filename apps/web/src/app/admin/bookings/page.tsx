import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { DataTable, type TableRow } from "@/components/admin/data-table";
import { assignDisputesToMe, requestDisputeEvidence } from "@/app/actions/admin";
import { getDisputes, shortId } from "@/lib/api/admin";
import { loadOrError } from "@/lib/api/load";
import { pkr } from "@/lib/cn";

export const metadata = { title: "Bookings and disputes · MEHFLIX admin" };

export default async function BookingsPage() {
  const loaded = await loadOrError(
    async () => {
      // Open queue first: open + under review, newest first.
      const [open, review] = await Promise.all([getDisputes({ status: "open" }), getDisputes({ status: "under_review" })]);
      return { items: [...open.items, ...review.items], total: open.total + review.total };
    },
    { signInNext: "/admin/bookings" },
  );
  if (!loaded.ok) {
    return (
      <div>
        <PageHeader crumbs={[{ label: "Bookings & disputes", href: "/admin/bookings" }, { label: "Operations" }]} title="Bookings and disputes" />
        <LoadError message={loaded.message} retryHref="/admin/bookings" />
      </div>
    );
  }
  const { items, total } = loaded.data;

  const rows: TableRow[] = items.map((d) => ({
    id: d.id,
    label: `Case #${shortId(d.id)}`,
    filter: d.status,
    sort: d.advance ?? 0,
    cells: [
      <Link key="c" href={`/admin/bookings/${d.id}`} className="tnum hover:underline">
        #{shortId(d.id)}
      </Link>,
      <span key="e">
        {d.event}
        <span className="block text-xs text-muted">{d.vendor}</span>
      </span>,
      d.city,
      d.advance === null ? <span className="text-muted">—</span> : pkr(d.advance),
      d.status,
    ],
  }));

  return (
    <div>
      <PageHeader
        crumbs={[{ label: "Bookings & disputes", href: "/admin/bookings" }, { label: "Operations" }]}
        title="Bookings and disputes"
        subtitle="Resolve escalated bookings and protected-advance cases."
      />
      <DataTable
        title="Open disputes"
        columns={["Case", "Event", "City", "Advance", "Status"]}
        rows={rows}
        total={total}
        noun="disputes"
        bulkActions={[
          {
            label: "Request evidence",
            done: "Evidence requested for",
            run: requestDisputeEvidence,
            confirm: { title: "Request evidence?", body: "Both parties are notified and the cases move to Under review.", confirmLabel: "Request evidence" },
          },
          { label: "Assign to me", done: "Assigned to you", run: assignDisputesToMe },
        ]}
      />
    </div>
  );
}
