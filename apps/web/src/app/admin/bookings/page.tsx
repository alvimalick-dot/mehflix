import Link from "next/link";
import { PageHeader, StateStrip } from "@/components/ui";
import { DataTable, type TableRow } from "@/components/admin/data-table";
import { pkr } from "@/lib/cn";
import { disputes } from "@/lib/mock-admin";

export const metadata = { title: "Bookings and disputes · MEHFLIX admin" };

export default function BookingsPage() {
  const rows: TableRow[] = disputes.map((d) => ({
    id: d.id,
    label: `Case #${d.id}`,
    filter: d.status,
    sort: d.advance,
    cells: [
      <Link key="c" href={`/admin/bookings/${d.id}`} className="tnum hover:underline">
        #{d.id}
      </Link>,
      d.event,
      d.city,
      pkr(d.advance),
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
        total={14}
        noun="disputes"
        bulkActions={[
          { label: "Request evidence", done: "Evidence requested for" },
          { label: "Assign to me", done: "Assigned to Sana Noor" },
        ]}
      />
      <StateStrip empty="No records to display" error="Couldn't load bookings & disputes" emptyAction="Clear filters" />
    </div>
  );
}
