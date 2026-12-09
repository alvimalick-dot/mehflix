import type { Metadata } from "next";
import { EmptyState, PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { ScreenLabel } from "@/components/host-quotes/bits";
import { CompareActions, CompareStack } from "@/components/host-quotes/compare-card";
import { getQuoteBundle } from "@/lib/api/host";
import { loadOrError } from "@/lib/api/load";
import { latestRevision } from "@/lib/host-ui";

export const metadata: Metadata = { title: "Compare quotes · MEHFLIX" };

export default async function ComparePage({ searchParams }: { searchParams: Promise<{ request?: string }> }) {
  const { request: requestId } = await searchParams;
  const loaded = await loadOrError(getQuoteBundle, { signInNext: "/host/quotes/compare" });
  if (!loaded.ok) {
    return (
      <>
        <PageHeader crumbs={[{ label: "Quotes", href: "/host/quotes" }, { label: "Compare quotes" }]} title="Compare quotes" />
        <LoadError message={loaded.message} retryHref="/host/quotes/compare" />
      </>
    );
  }
  const { requests, quotes } = loaded.data;
  const request = (requestId && requests.find((r) => r.id === requestId)) || requests.find((r) => r.quoteIds.length) || requests[0];
  const list = (request?.quoteIds ?? []).map((id) => quotes.find((q) => q.id === id)!).filter(Boolean);
  const cheapest = list.length ? Math.min(...list.map((q) => latestRevision(q).price)) : 0;

  return (
    <>
      <ScreenLabel>03 / Compare quotes</ScreenLabel>
      <PageHeader
        crumbs={[{ label: "Quotes", href: "/host/quotes" }, { label: "Compare quotes" }]}
        title="Compare quotes"
        subtitle={
          <>
            {request ? `${request.event} · ${request.category} · ` : ""}
            {list.length} {list.length === 1 ? "response" : "responses"}
          </>
        }
      />

      {list.length === 0 ? (
        <EmptyState title="No quotes yet" body="Quotes appear here when vendors reply." />
      ) : (
        <div
          role="region"
          aria-roledescription="carousel"
          aria-label="Vendor quotes. On small screens, swipe sideways for the next vendor."
          tabIndex={0}
          className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 px-4 pb-4 [scrollbar-width:thin] lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-6 lg:overflow-visible lg:px-0"
        >
          {list.map((q, i) => (
            <section
              key={q.id}
              aria-roledescription="slide"
              aria-label={`${q.vendor}, ${i + 1} of ${list.length}`}
              className="w-[86vw] max-w-92.5 shrink-0 snap-start lg:w-auto lg:max-w-none"
            >
              <p className="mb-3 text-sm text-gel lg:hidden">
                {q.vendor} <span aria-hidden>/</span> <span className="tnum">{i + 1} of {list.length}</span>
                {i < list.length - 1 && <> · Swipe for next vendor</>}
              </p>
              <CompareStack quote={q} />
              <CompareActions quote={q} />
              {latestRevision(q).price === cheapest && list.length > 1 && (
                <p className="mt-3 text-sm font-bold lg:pl-4">Lowest latest quote</p>
              )}
              <p className="mt-3 text-sm text-muted lg:hidden">
                Revision {latestRevision(q).n} is the latest quote.{q.revisions.length > 1 && " Earlier revisions remain in the stack."}
              </p>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
