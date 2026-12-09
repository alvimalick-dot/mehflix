import { notFound } from "next/navigation";
import { Display, PageHeader, StateStrip } from "@/components/ui";
import { DisputeResolution } from "@/components/admin/dispute-resolution";
import { BoxStatic } from "@/components/admin/fields";
import { pkr } from "@/lib/cn";
import { disputeById, refundRules, resolutionTypes } from "@/lib/mock-admin";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  return { title: `Dispute #${(await params).id.toUpperCase()} · MEHFLIX admin` };
}

export default async function DisputeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const d = disputeById((await params).id);
  if (!d) notFound();

  return (
    <div>
      <PageHeader
        crumbs={[{ label: "Bookings & disputes", href: "/admin/bookings" }, { label: "Operations" }]}
        title={`Dispute #${d.id}`}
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
            <BoxStatic label="Protected advance">{pkr(d.advance)}</BoxStatic>
          </div>
        </section>
        <DisputeResolution
          caseId={d.id}
          advance={d.advance}
          resolved={d.status === "Resolved"}
          outcomes={resolutionTypes}
          rules={refundRules}
        />
      </div>
      <StateStrip empty="No records to display" error="Couldn't load bookings & disputes" emptyAction="Clear filters" />
    </div>
  );
}
