import type { Metadata } from "next";
import { PageHeader, StateStrip } from "@/components/ui";
import { ScreenLabel } from "@/components/host-quotes/bits";
import { CompareActions, CompareStack } from "@/components/host-quotes/compare-card";
import { DataSourceBadge } from "@/components/ui/data-source";
import { getQuoteBundle } from "@/lib/api/host";
import { load } from "@/lib/api/load";
import { hostQuotes, latestRevision, quoteRequests, type HostQuote, type QuoteRequest } from "@/lib/mock-host-bookings";

export const metadata: Metadata = { title: "Compare quotes · MEHFLIX" };

export default async function ComparePage({ searchParams }: { searchParams: Promise<{ request?: string }> }) {
  const { request: requestId } = await searchParams;
  const loaded = await load<{ requests: QuoteRequest[]; quotes: HostQuote[] }>(
    getQuoteBundle,
    () => ({ requests: quoteRequests, quotes: hostQuotes }),
    { needsAuth: true },
  );
  const live = loaded.source === "api";
  const { requests, quotes } = loaded.data;
  const request = (requestId && requests.find((r) => r.id === requestId)) || requests.find((r) => r.quoteIds.length) || requests[0];
  const list = (request?.quoteIds ?? []).map((id) => quotes.find((q) => q.id === id)!).filter(Boolean);
  const cheapest = list.length ? Math.min(...list.map((q) => latestRevision(q).price)) : 0;

  return (
    <>
      <DataSourceBadge loaded={loaded} />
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
        <p className="border-[1.5px] border-ink bg-white p-5">No quotes yet. Vendors usually reply within a day.</p>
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
              <CompareStack quote={q} live={live} />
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

      <StateStrip empty="No quotes yet" error="Couldn’t load quotes" />
    </>
  );
}
