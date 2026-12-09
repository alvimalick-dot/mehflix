import { notFound } from "next/navigation";
import { Display, PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { DisputeResolution } from "@/components/admin/dispute-resolution";
import { BoxStatic } from "@/components/admin/fields";
import { getDispute, getRefundTarget, isUuid, shortId, type RefundTarget } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { loadOrError } from "@/lib/api/load";
import { pkr } from "@/lib/cn";
import { resolutionTypes } from "@/lib/admin-ui";
import type { Dispute } from "@/lib/types/admin";

type Detail = { dispute: Dispute; refund: RefundTarget | null };

/** Dispute by API id. Null when the id is not a dispute (the page 404s). */
function loadDispute(id: string) {
  return loadOrError<Detail | null>(
    async () => {
      if (!isUuid(id)) return null;
      let dispute: Dispute;
      try {
        dispute = await getDispute(id);
      } catch (err) {
        if (err instanceof ApiError && (err.status === 404 || err.status === 400)) return null;
        throw err;
      }
      const refund = dispute.bookingId ? await getRefundTarget(dispute.bookingId) : null;
      return { dispute: refund && dispute.advance === null ? { ...dispute, advance: refund.advance } : dispute, refund };
    },
    { signInNext: `/admin/bookings/${id}` },
  );
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  return { title: `Dispute #${shortId((await params).id).toUpperCase()} · MEHFLIX admin` };
}

export default async function DisputeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const loaded = await loadDispute(id);
  if (!loaded.ok) {
    return (
      <div>
        <PageHeader crumbs={[{ label: "Bookings & disputes", href: "/admin/bookings" }, { label: "Operations" }]} title="Dispute" />
        <LoadError message={loaded.message} retryHref={`/admin/bookings/${id}`} />
      </div>
    );
  }
  if (!loaded.data) notFound();
  const { dispute: d, refund } = loaded.data;
  const closed = d.status === "Resolved" || d.status === "Rejected";

  return (
    <div>
      <PageHeader
        crumbs={[{ label: "Bookings & disputes", href: "/admin/bookings" }, { label: "Operations" }]}
        title={`Dispute #${shortId(d.id)}`}
        subtitle={
          <>
            {d.event} <span aria-hidden>·</span> {d.vendor} <span aria-hidden>·</span> {d.status}
          </>
        }
      />
      <div className="grid items-stretch gap-5 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="history" className="border border-line bg-white p-4">
          <Display as="h2" className="text-xl md:text-[1.6rem]">
            <span id="history">Case history and evidence</span>
          </Display>
          <div className="mt-5 flex flex-col gap-3">
            <BoxStatic label="Customer issue">{d.customerIssue}</BoxStatic>
            <BoxStatic label="Vendor reply">{d.vendorReply}</BoxStatic>
            <BoxStatic label="Evidence">{d.evidence}</BoxStatic>
            <BoxStatic label="Protected advance">
              {d.advance === null ? (
                <span className="text-muted">Not available: the admin API doesn’t expose this booking’s payments yet.</span>
              ) : (
                pkr(d.advance)
              )}
            </BoxStatic>
            {d.resolution && <BoxStatic label="Recorded resolution">{d.resolution}</BoxStatic>}
          </div>
        </section>
        <DisputeResolution
          key={`${d.id}:${d.status}`}
          caseId={shortId(d.id)}
          advance={d.advance}
          resolved={closed}
          closedNote={d.status === "Rejected" ? "This case is closed." : undefined}
          outcomes={resolutionTypes}
          disputeId={d.id}
          refund={refund}
        />
      </div>
    </div>
  );
}
