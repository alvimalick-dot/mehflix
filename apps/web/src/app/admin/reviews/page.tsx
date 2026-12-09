import { PageHeader, StateStrip } from "@/components/ui";
import { DataSourceBadge } from "@/components/ui/data-source";
import { DataTable, type TableRow } from "@/components/admin/data-table";
import { moderateReviews } from "@/app/actions/admin";
import { getReviewsForModeration, shortId } from "@/lib/api/admin";
import { load } from "@/lib/api/load";
import { flaggedReviews } from "@/lib/mock-admin";

export const metadata = { title: "Review moderation · MEHFLIX admin" };

export default async function ReviewsPage() {
  const loaded = await load(
    () => getReviewsForModeration({ status: "pending" }),
    () => ({ items: flaggedReviews, total: 14, page: 1, pageSize: flaggedReviews.length }),
    { needsAuth: true },
  );
  const live = loaded.source === "api";
  const { items, total } = loaded.data;

  const rows: TableRow[] = items.map((r) => ({
    id: r.id,
    label: `Review #${shortId(r.id)}`,
    filter: r.status,
    sort: r.rating,
    cells: [
      <span key="id" className="tnum">
        #{shortId(r.id)}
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
      <DataSourceBadge loaded={loaded} />
      <PageHeader
        crumbs={[{ label: "Reviews", href: "/admin/reviews" }, { label: "Operations" }]}
        title="Review moderation"
        subtitle="Check flagged marketplace reviews and record decisions."
      />
      <DataTable
        title={live ? "Reviews awaiting moderation" : "Flagged reviews"}
        columns={["Review", "Vendor", "Rating", live ? "Review text" : "Reason", "Status"]}
        rows={rows}
        total={total}
        noun="reviews"
        footerActions
        bulkActions={[
          {
            label: "Keep review",
            done: "Kept",
            run: live ? moderateReviews.bind(null, "publish") : undefined,
            confirm: live
              ? { title: "Publish the selected reviews?", body: "They appear on the vendor pages and count towards the rating.", confirmLabel: "Keep reviews" }
              : undefined,
          },
          {
            label: "Hide selected",
            done: "Hidden from vendor pages",
            tone: "danger",
            run: live ? moderateReviews.bind(null, "reject") : undefined,
            confirm: live
              ? {
                  title: "Hide the selected reviews?",
                  body: "They are removed from vendor pages and the vendor rating is recalculated. This is recorded in the audit log.",
                  confirmLabel: "Hide reviews",
                  tone: "danger",
                }
              : undefined,
          },
        ]}
      />
      <StateStrip empty="No records to display" error="Couldn't load reviews" emptyAction="Clear filters" />
    </div>
  );
}
