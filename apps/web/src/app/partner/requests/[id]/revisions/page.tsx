import { notFound } from "next/navigation";
import { ButtonLink, PageHeader, StateStrip } from "@/components/ui";
import { QuoteStack } from "@/components/ui/production";
import { DataSourceBadge } from "@/components/ui/data-source";
import { RevisionHistory } from "@/components/partner";
import { requestsLoaded } from "@/lib/api/partner";
import { partner, quoteRevisions, requestById } from "@/lib/mock-partner";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const r = requestById((await params).id);
  return { title: `Quote revision history · ${r?.event ?? "Request"} · MEHFLIX` };
}

export default async function RevisionsPage({ params }: { params: Promise<{ id: string }> }) {
  const r = requestById((await params).id);
  if (!r) notFound();
  const latest = quoteRevisions[quoteRevisions.length - 1]!;
  return (
    <>
      <DataSourceBadge loaded={requestsLoaded(r)} />
      <PageHeader
        crumbs={[
          { label: "Requests", href: "/partner/requests" },
          { label: r.event, href: `/partner/requests/${r.id}` },
          { label: "Revision history" },
        ]}
        title="Quote revision history"
        subtitle={`Quote ${r.quoteId} · ${r.event}`}
      />
      <div className="grid items-start gap-8 lg:grid-cols-[1fr_1.2fr]">
        <section aria-label="Revisions">
          <RevisionHistory revisions={quoteRevisions} detailed />
          <p className="mt-6 text-muted">
            Revision {latest.n} is the latest. The previous papers stay in this history.
          </p>
          <ButtonLink href={`/partner/requests/${r.id}/quote`} variant="secondary" className="mt-8 w-full sm:w-56">
            Back to quote
          </ButtonLink>
        </section>
        <QuoteStack
          vendor={partner.name}
          scope="PA, microphones, lighting and crew"
          meta={[r.event, r.date, "30% protected advance"]}
          revisions={quoteRevisions}
          className="hidden lg:block"
        />
      </div>
      <StateStrip empty="No revisions yet" error="Couldn’t load revisions" />
    </>
  );
}
