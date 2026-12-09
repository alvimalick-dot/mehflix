import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { DataTable, type TableRow } from "@/components/admin/data-table";
import { moderateReviews } from "@/app/actions/admin";
import { getReviewsForModeration, shortId } from "@/lib/api/admin";
import { loadOrError } from "@/lib/api/load";

export const metadata = { title: "Review moderation · MEHFLIX admin" };

export default async function ReviewsPage() {
  const loaded = await loadOrError(() => getReviewsForModeration({ status: "pending" }), { signInNext: "/admin/reviews" });
  if (!loaded.ok) {
    return (
      <div>
        <PageHeader crumbs={[{ label: "Reviews", href: "/admin/reviews" }, { label: "Operations" }]} title="Review moderation" />
        <LoadError message={loaded.message} retryHref="/admin/reviews" />
      </div>
    );
  }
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
      <PageHeader
        crumbs={[{ label: "Reviews", href: "/admin/reviews" }, { label: "Operations" }]}
        title="Review moderation"
        subtitle="Check flagged marketplace reviews and record decisions."
      />
      <DataTable
        title="Reviews awaiting moderation"
        columns={["Review", "Vendor", "Rating", "Review text", "Status"]}
        rows={rows}
        total={total}
        noun="reviews"
        footerActions
        bulkActions={[
          {
            label: "Keep review",
            done: "Kept",
            run: moderateReviews.bind(null, "publish"),
            confirm: { title: "Publish the selected reviews?", body: "They appear on the vendor pages and count towards the rating.", confirmLabel: "Keep reviews" },
          },
          {
            label: "Hide selected",
            done: "Hidden from vendor pages",
            tone: "danger",
            run: moderateReviews.bind(null, "reject"),
            confirm: {
              title: "Hide the selected reviews?",
              body: "They are removed from vendor pages and the vendor rating is recalculated. This is recorded in the audit log.",
              confirmLabel: "Hide reviews",
              tone: "danger",
            },
          },
        ]}
      />
    </div>
  );
}
