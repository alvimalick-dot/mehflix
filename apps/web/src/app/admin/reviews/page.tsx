import { PageHeader, StateStrip } from "@/components/ui";
import { DataTable, type TableRow } from "@/components/admin/data-table";
import { flaggedReviews } from "@/lib/mock-admin";

export const metadata = { title: "Review moderation · MEHFLIX admin" };

export default function ReviewsPage() {
  const rows: TableRow[] = flaggedReviews.map((r) => ({
    id: r.id,
    label: `Review #${r.id}`,
    filter: r.status,
    sort: r.rating,
    cells: [
      <span key="id" className="tnum">
        #{r.id}
      </span>,
      r.vendor,
      <span key="r" aria-label={`${r.rating} out of 5`}>
        {r.rating} / 5
      </span>,
      <span key="re" className={r.severe ? "text-error" : undefined}>
        {r.reason}
      </span>,
      r.status,
    ],
  }));

  return (
    <div>
      <PageHeader
        crumbs={[{ label: "Reviews", href: "/admin/reviews" }, { label: "Operations" }]}
        title="Review moderation"
        subtitle="Check flagged marketplace reviews and record decisions."
      />
      <DataTable
        title="Flagged reviews"
        columns={["Review", "Vendor", "Rating", "Reason", "Status"]}
        rows={rows}
        total={14}
        noun="reviews"
        footerActions
        bulkActions={[
          { label: "Keep review", done: "Kept" },
          { label: "Hide selected", done: "Hidden from vendor pages", tone: "danger" },
        ]}
      />
      <StateStrip empty="No records to display" error="Couldn't load reviews" emptyAction="Clear filters" />
    </div>
  );
}
