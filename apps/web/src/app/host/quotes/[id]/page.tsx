import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ButtonLink, Display, buttonClass } from "@/components/ui";
import { DataSourceBadge } from "@/components/ui/data-source";
import { acceptQuote } from "@/app/actions/host";
import { ActionButton } from "@/components/host-quotes/action-button";
import { getHostQuote, loadDetail } from "@/lib/api/host";
import { QuoteStack } from "@/components/ui/production";
import { BackLink, ScreenLabel, StickyActions } from "@/components/host-quotes/bits";
import { CompareStack, revisionTone } from "@/components/host-quotes/compare-card";
import { cn, pkr, pkrDelta } from "@/lib/cn";
import { ADVANCE_RATE, countWord, quoteById, type HostQuote, type QuoteRevision } from "@/lib/mock-host-bookings";

const loadQuote = (id: string) => loadDetail<HostQuote | null>(id, getHostQuote, () => quoteById(id));

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const q = (await loadQuote(id)).data;
  return { title: q ? `What changed · ${q.vendor} · MEHFLIX` : "Quote · MEHFLIX" };
}

type Cell = { value: string; note?: string; tone?: "muted" | "error" };
type Row = { label: string; earlier: string; latest: Cell; flagged?: boolean };

function moneyRow(label: string, a: number, b: number, prefix = ""): Row {
  const d = b - a;
  return {
    label,
    earlier: prefix + pkr(a),
    latest: { value: prefix + pkr(b), note: d === 0 ? "No change" : pkrDelta(d), tone: "muted" },
  };
}

function diff(earlier: QuoteRevision, latest: QuoteRevision): Row[] {
  const labels: string[] = [];
  for (const t of [...earlier.terms, ...latest.terms]) if (!labels.includes(t.label)) labels.push(t.label);
  const find = (r: QuoteRevision, l: string) => r.terms.find((t) => t.label === l);
  const termRows: (Row & { hinted: boolean })[] = labels.map((label) => {
    const e = find(earlier, label);
    const l = find(latest, label);
    const ev = e?.value ?? null;
    const lv = l?.value ?? null;
    const hint = l?.hint ?? e?.hint;
    let cell: Cell;
    let flagged = false;
    if (lv === null && ev !== null) {
      cell = { value: "Not stated", note: "Confirm with vendor", tone: "error" };
      flagged = true;
    } else if (lv === null) cell = { value: "Not stated", note: hint, tone: "muted" };
    else if (ev === null) cell = { value: lv, note: "Newly stated", tone: "muted" };
    else cell = { value: lv, note: lv === ev ? "No change" : "Changed", tone: "muted" };
    return { label, earlier: ev ?? "Not stated", latest: cell, flagged, hinted: !!hint };
  });
  const pct = `${Math.round(ADVANCE_RATE * 100)}% · `;
  return [
    moneyRow("Total", earlier.price, latest.price),
    ...termRows.filter((r) => !r.hinted),
    moneyRow("Advance", earlier.price * ADVANCE_RATE, latest.price * ADVANCE_RATE, pct),
    ...termRows.filter((r) => r.hinted),
  ];
}

export default async function QuoteChangesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const loaded = await loadQuote(id);
  const quote = loaded.data;
  if (!quote) notFound();
  const live = loaded.source === "api";
  const accept = (label: string, className?: string) =>
    live ? (
      quote.status === "open" ? (
        <ActionButton action={acceptQuote.bind(null, quote.id)} className={buttonClass("secondary", "md", className)} pendingLabel="Accepting…">
          {label}
        </ActionButton>
      ) : null
    ) : (
      <ButtonLink href={`/host/checkout?quote=${quote.id}`} variant="secondary" className={className}>
        {label}
      </ButtonLink>
    );

  const revs = quote.revisions;
  const latest = revs[revs.length - 1]!;
  const earlier = revs[revs.length - 2];

  const header = (
    <>
      <DataSourceBadge loaded={loaded} />
      <ScreenLabel>01 / Quote revision changes</ScreenLabel>
      <BackLink href="/host/quotes/compare">Compare quotes</BackLink>
      <Display className="text-[2.5rem] md:text-[4rem]">{earlier ? "What changed" : "Original quote"}</Display>
      <p className="mt-2 text-muted md:text-lg">
        {quote.vendor} · {quote.slot}
      </p>
    </>
  );

  if (!earlier) {
    return (
      <>
        {header}
        <p className="mt-6 max-w-xl">This is the vendor&rsquo;s first quote. Nothing has changed yet.</p>
        <div className="mt-6 md:hidden">
          <CompareStack quote={quote} showAccept={false} />
        </div>
        <QuoteStack
          className="mt-6 hidden max-w-2xl md:block"
          vendor={quote.vendor}
          scope={quote.scope}
          meta={[`Valid until ${quote.validUntil}`, quote.responseTime]}
          revisions={revs}
        />
        <StickyActions>
          {live ? (
            quote.status === "open" && (
              <ActionButton action={acceptQuote.bind(null, quote.id)} className={buttonClass("primary", "md")} pendingLabel="Accepting…">
                Accept quote
              </ActionButton>
            )
          ) : (
            <ButtonLink href={`/host/checkout?quote=${quote.id}`}>Accept quote</ButtonLink>
          )}
          <ButtonLink href={`/host/quotes/${quote.id}/source`} variant="secondary">
            View source quote
          </ButtonLink>
        </StickyActions>
      </>
    );
  }

  const rows = diff(earlier, latest);
  const d = latest.price - earlier.price;
  const dropped = rows.filter((r) => r.flagged).length;

  return (
    <>
      {header}

      <div role="status" className="mt-6 border-[1.5px] border-ink bg-rev-yellow px-3 py-3 md:min-h-19">
        <p className="font-bold tnum">
          {d === 0 ? `Same total in Revision ${latest.n}` : `${pkr(Math.abs(d))} ${d < 0 ? "less" : "more"} in Revision ${latest.n}`}
        </p>
        <p className="mt-1 text-sm">
          {dropped === 0
            ? "Every earlier term is still stated."
            : `${countWord(dropped)} ${dropped === 1 ? "term is" : "terms are"} no longer stated.`}
        </p>
      </div>

      <table className="mt-5 w-full border-collapse text-left tnum">
        <caption className="sr-only">
          Terms in revision {earlier.n} compared with revision {latest.n}
        </caption>
        <thead>
          <tr className="max-md:grid max-md:grid-cols-2">
            <th scope="col" className="w-[24%] border-[1.5px] border-b-0 border-ink bg-white px-3 py-3 font-bold max-md:hidden">
              Terms
            </th>
            <th scope="col" className={cn("px-3 py-3 text-sm font-bold md:w-[32%]", revisionTone(earlier.n))}>
              Revision {earlier.n} · Earlier
            </th>
            <th scope="col" className={cn("px-3 py-3 text-sm font-bold", revisionTone(latest.n))}>
              Revision {latest.n} · Latest
            </th>
          </tr>
        </thead>
        <tbody className="border-[1.5px] border-ink bg-white">
          {rows.map((r) => (
            <tr key={r.label} className="border-b-[1.5px] border-ink last:border-b-0 max-md:grid max-md:grid-cols-2 max-md:gap-x-3 max-md:px-3 max-md:py-2">
              <th scope="row" className="px-3 py-3 font-bold max-md:col-span-2 max-md:p-0 max-md:text-sm md:py-6">
                {r.label}
              </th>
              <td className="px-3 py-3 max-md:p-0 max-md:text-sm md:py-6">{r.earlier}</td>
              <td className="px-3 py-3 max-md:p-0 max-md:text-sm md:py-4">
                <span className={cn(r.latest.tone === "error" && "text-muted")}>{r.latest.value}</span>
                {r.latest.note && (
                  <span className={cn("block text-sm", r.latest.tone === "error" ? "text-error" : "text-muted")}>
                    {r.latest.note}
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <StickyActions>
        <ButtonLink href={`/host/quotes/${quote.id}/source`} className="md:min-w-55">
          View source quotes
        </ButtonLink>
        {accept(`Accept revision ${latest.n}`, "max-md:hidden")}
      </StickyActions>

      <section aria-labelledby="all-revisions" className="mt-14 max-w-2xl">
        <Display as="h2" className="text-[1.75rem]">
          <span id="all-revisions">All revisions</span>
        </Display>
        <p className="mt-1 text-sm text-muted">Latest on top. Earlier papers stay in the stack.</p>
        {/* Shared QuoteStack header row overflows below ~560 px, so mobile uses the compare stack. */}
        <div className="mt-5 md:hidden">
          <CompareStack quote={quote} showAccept={false} />
        </div>
        <QuoteStack
          className="mt-5 hidden md:block"
          vendor={quote.vendor}
          scope={quote.scope}
          meta={[`Valid until ${quote.validUntil}`, quote.responseTime]}
          revisions={revs}
        />
      </section>
    </>
  );
}
