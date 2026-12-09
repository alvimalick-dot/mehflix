import { notFound } from "next/navigation";
import { Display, PageHeader, StateStrip } from "@/components/ui";
import { DataSourceBadge } from "@/components/ui/data-source";
import { DisputeResolution } from "@/components/admin/dispute-resolution";
import { BoxStatic } from "@/components/admin/fields";
import { getDispute, getRefundTarget, shortId, type RefundTarget } from "@/lib/api/admin";
import { load } from "@/lib/api/load";
import { pkr } from "@/lib/cn";
import { disputeById, refundRules, resolutionTypes, type Dispute } from "@/lib/mock-admin";

type Detail = { dispute: Dispute; refund: RefundTarget | null };

/** Live dispute by API id; demo ids (D-083) and API 400/404s fall back to the demo record, if any. */
function loadDispute(id: string) {
  return load<Detail | null>(
    async () => {
      const dispute = await getDispute(id);
      const refund = dispute.bookingId ? await getRefundTarget(dispute.bookingId) : null;
      return { dispute: refund && dispute.advance === null ? { ...dispute, advance: refund.advance } : dispute, refund };
    },
    () => {
      const d = disputeById(id);
      return d ? { dispute: d, refund: null } : null;
    },
    { needsAuth: true },
  );
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  return { title: `Dispute #${shortId((await params).id).toUpperCase()} · MEHFLIX admin` };
}

export default async function DisputeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const loaded = await loadDispute((await params).id);
  if (!loaded.data) notFound();
  const { dispute: d, refund } = loaded.data;
  const live = loaded.source === "api";
  const closed = d.status === "Resolved" || d.status === "Rejected";

  return (
    <div>
      <DataSourceBadge loaded={loaded} />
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
          rules={refundRules}
          disputeId={live ? d.id : undefined}
          refund={live ? refund : undefined}
        />
      </div>
      <StateStrip empty="No records to display" error="Couldn't load bookings & disputes" emptyAction="Clear filters" />
    </div>
  );
}
