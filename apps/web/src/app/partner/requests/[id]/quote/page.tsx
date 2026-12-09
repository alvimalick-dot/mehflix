import { notFound } from "next/navigation";
import { StateStrip } from "@/components/ui";
import { DataSourceBadge } from "@/components/ui/data-source";
import { QuoteBuilder } from "@/components/partner/quote-builder";
import { requestsLoaded } from "@/lib/api/partner";
import { quoteRevisions, requestById } from "@/lib/mock-partner";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const r = requestById((await params).id);
  return { title: `Build a quote · ${r?.event ?? "Request"} · MEHFLIX` };
}

export default async function QuotePage({ params }: { params: Promise<{ id: string }> }) {
  const r = requestById((await params).id);
  if (!r) notFound();
  const loaded = requestsLoaded(r);
  return (
    <>
      <DataSourceBadge loaded={loaded} />
      <QuoteBuilder request={r} revisions={quoteRevisions} />
      <StateStrip empty="No requests information yet" error="Couldn’t load requests" />
    </>
  );
}
