import Link from "next/link";
import { PageHeader, StateStrip } from "@/components/ui";
import { DataSourceBadge } from "@/components/ui/data-source";
import { DataTable, type TableRow } from "@/components/admin/data-table";
import { assignDisputesToMe, requestDisputeEvidence } from "@/app/actions/admin";
import { getDisputes, shortId } from "@/lib/api/admin";
import { load } from "@/lib/api/load";
import { pkr } from "@/lib/cn";
import { disputes } from "@/lib/mock-admin";

export const metadata = { title: "Bookings and disputes · MEHFLIX admin" };

export default async function BookingsPage() {
  const loaded = await load(
    async () => {
      // Open queue first: open + under review, newest first.
      const [open, review] = await Promise.all([getDisputes({ status: "open" }), getDisputes({ status: "under_review" })]);
      return { items: [...open.items, ...review.items], total: open.total + review.total };
    },
    () => ({ items: disputes, total: 14 }),
    { needsAuth: true },
  );
  const live = loaded.source === "api";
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
      live ? (
        <span key="e">
          {d.event}
          <span className="block text-xs text-muted">{d.vendor}</span>
        </span>
      ) : (
        d.event
      ),
      d.city,
      d.advance === null ? <span className="text-muted">—</span> : pkr(d.advance),
      d.status,
    ],
  }));

  return (
    <div>
      <DataSourceBadge loaded={loaded} />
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
            run: live ? requestDisputeEvidence : undefined,
            confirm: live
              ? { title: "Request evidence?", body: "Both parties are notified and the cases move to Under review.", confirmLabel: "Request evidence" }
              : undefined,
          },
          { label: "Assign to me", done: "Assigned to Sana Noor", run: live ? assignDisputesToMe : undefined },
        ]}
      />
      <StateStrip empty="No records to display" error="Couldn't load bookings & disputes" emptyAction="Clear filters" />
    </div>
  );
}
