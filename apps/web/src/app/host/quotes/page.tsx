import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink, PageHeader, StateStrip, StatusPill, Tabs } from "@/components/ui";
import { DataSourceBadge } from "@/components/ui/data-source";
import { getQuoteBundle, type QuoteBundle } from "@/lib/api/host";
import { load } from "@/lib/api/load";
import { pkr } from "@/lib/cn";
import { hostQuotes, latestRevision, quoteRequests as demoRequests, type HostQuote, type QuoteRequest } from "@/lib/mock-host-bookings";

export const metadata: Metadata = { title: "Quotes · MEHFLIX" };

function lowestIn(quotes: HostQuote[], ids: string[]) {
  const prices = ids.map((id) => quotes.find((q) => q.id === id)).filter((q) => !!q).map((q) => latestRevision(q).price);
  return prices.length ? Math.min(...prices) : null;
}

const pad = (n: number) => String(n).padStart(2, "0");

function actionFor(r: QuoteRequest) {
  if (r.quoteIds.length) return { href: `/host/quotes/compare?request=${r.id}`, label: "Compare quotes" };
  if (r.status === "expired") return { href: `/host/quotes/request`, label: "Send again" };
  return { href: `/host/inbox`, label: "Message vendors" };
}

export default async function QuotesPage() {
  const loaded = await load<QuoteBundle | { requests: QuoteRequest[]; quotes: HostQuote[] }>(
    getQuoteBundle,
    () => ({ requests: demoRequests, quotes: hostQuotes }),
    { needsAuth: true },
  );
  const { requests: quoteRequests, quotes } = loaded.data;
  const lowest = (ids: string[]) => lowestIn(quotes, ids);
  const open = quoteRequests.filter((r) => r.status !== "expired");
  const accepted = loaded.source === "api" ? quotes.filter((q) => q.status === "accepted").length : 1;
  return (
    <>
      <DataSourceBadge loaded={loaded} />
      <PageHeader
        crumbs={[{ label: "Overview", href: "/host" }, { label: "Quotes" }]}
        title="Quotes"
        subtitle="Requests you’ve sent and the quotes vendors sent back"
        actions={<ButtonLink href="/host/quotes/request">Request a quote</ButtonLink>}
      />

      <Tabs
        className="mb-6"
        items={[
          { label: `Open · ${pad(open.length)}` },
          { label: `Accepted · ${pad(accepted)}`, href: "/host/bookings" },
          { label: `Expired · ${pad(quoteRequests.length - open.length)}` },
        ]}
      />

      {quoteRequests.length === 0 && (
        <p className="border-[1.5px] border-ink bg-white p-5">No quote requests yet. Request quotes from a line on your run sheet.</p>
      )}

      {/* Desktop table */}
      <div className={quoteRequests.length ? "hidden border-[1.5px] border-ink bg-white md:block" : "hidden"}>
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">Quote requests</caption>
          <thead>
            <tr className="bg-ink text-sm text-white">
              <th scope="col" className="px-4 py-2.5 font-bold">Call time and activity</th>
              <th scope="col" className="px-3 py-2.5 font-bold">Category</th>
              <th scope="col" className="px-3 py-2.5 font-bold">Vendors</th>
              <th scope="col" className="px-3 py-2.5 text-right font-bold">Lowest quote</th>
              <th scope="col" className="px-3 py-2.5 font-bold">Status</th>
              <th scope="col" className="px-4 py-2.5 font-bold">
                <span className="sr-only">Next step</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {quoteRequests.map((r) => {
              const a = actionFor(r);
              const low = lowest(r.quoteIds);
              return (
                <tr key={r.id} className="border-b-[1.5px] border-ink last:border-b-0">
                  <td className="px-4 py-3.5">
                    <span className="block font-bold tnum">{r.slot}</span>
                    <span className="text-sm text-muted">
                      {r.event} · sent {r.sent}
                    </span>
                  </td>
                  <td className="px-3 py-3.5 whitespace-nowrap">{r.category}</td>
                  <td className="px-3 py-3.5 text-sm">{r.invited.join(", ")}</td>
                  <td className="px-3 py-3.5 text-right font-bold whitespace-nowrap tnum">{low ? pkr(low) : "—"}</td>
                  <td className="px-3 py-3">
                    <StatusPill status={r.status} label={r.statusLabel} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link href={a.href} className="inline-flex min-h-11 items-center font-bold whitespace-nowrap hover:underline">
                      {a.label} <span aria-hidden className="ml-1">→</span>
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <ul className="flex flex-col gap-3 md:hidden">
        {quoteRequests.map((r) => {
          const a = actionFor(r);
          const low = lowest(r.quoteIds);
          return (
            <li key={r.id} className="border-[1.5px] border-ink bg-white p-3.5">
              <p className="font-bold tnum">{r.slot}</p>
              <p className="text-sm text-muted">
                {r.event} · {r.category}
              </p>
              <p className="mt-1 text-sm">{r.invited.length} vendors invited{low ? ` · from ${pkr(low)}` : ""}</p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <StatusPill status={r.status} label={r.statusLabel} />
                <Link href={a.href} className="inline-flex min-h-11 items-center font-bold">
                  {a.label} <span aria-hidden className="ml-1">→</span>
                </Link>
              </div>
            </li>
          );
        })}
      </ul>

      <StateStrip empty="No quote requests yet" error="Couldn’t load quotes" emptyAction="Request a quote" />
    </>
  );
}
