"use client";

import Link from "next/link";
import { useId, useState, useTransition } from "react";
import { sendQuote } from "@/app/actions/partner";
import { Button, ButtonLink, Card, Display, PageHeader } from "@/components/ui";
import { pkr } from "@/lib/cn";
import type { PartnerRequest, QuoteLine } from "@/lib/types/partner";
import { BoxInput, RevisionHistory } from "./index";

const toNumber = (v: string) => Number(v.replace(/[^\d]/g, "")) || 0;

/** Line-item quote builder with a live PDF-style preview. */
export function QuoteBuilder({ request, vendorName, category }: { request: PartnerRequest; vendorName: string; category: string }) {
  const uid = useId();
  const revisions = request.revisions;
  const revisionNo = revisions.length + 1;
  const [lines, setLines] = useState<QuoteLine[]>([{ id: `${uid}-1`, label: "", amount: 0 }]);
  const [inclusions, setInclusions] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [advancePct, setAdvancePct] = useState(0);
  const [terms, setTerms] = useState("");
  const [sent, setSent] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, startSending] = useTransition();

  const total = lines.reduce((s, l) => s + l.amount, 0);
  const advance = Math.round((total * advancePct) / 100);

  const update = (id: string, patch: Partial<QuoteLine>) =>
    setLines((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l)));

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Requests", href: "/partner/requests" }, { label: request.event, href: `/partner/requests/${request.id}` }, { label: "Quote" }]}
        title={
          <>
            <span className="sm:hidden">Build your quote</span>
            <span className="hidden sm:inline">Build a quote</span>
          </>
        }
        subtitle={
          <>
            {request.event}
            {category && ` · ${category}`} · Revision {revisionNo}
            <span className="block sm:hidden">{pkr(total)} total</span>
          </>
        }
      />

      {sent && (
        <div role="status" className="mb-6 flex flex-wrap items-center justify-between gap-4 border-[1.5px] border-ink bg-rev-blue p-4">
          <p className="font-bold tnum">
            <span aria-hidden>✓ </span>
            {pkr(total)} quote sent to the client.
            {note && <span className="block text-sm font-normal">{note}</span>}
          </p>
          <Link href="/partner/requests" className="inline-flex min-h-11 items-center font-bold underline-offset-4 hover:underline">
            Back to requests
          </Link>
        </div>
      )}

      <div className="grid items-stretch gap-5 lg:grid-cols-[1.25fr_1fr]">
        <Card title="Quote builder" className="flex flex-col print:hidden" bodyClassName="flex flex-1 flex-col">
          <form
            className="flex flex-1 flex-col"
            onSubmit={(e) => {
              e.preventDefault();
              setError(null);
              startSending(async () => {
                const res = await sendQuote(request.id, { lines, inclusions, validUntil, advancePct, terms });
                if (res.error) {
                  setError(res.error);
                  return;
                }
                setNote(res.info ?? null);
                setSent(true);
                window.scrollTo({ top: 0 });
              });
            }}
          >
            <fieldset className="flex flex-col gap-3">
              <legend className="sr-only">Line items</legend>
              {lines.map((l, i) => (
                <div key={l.id} className="grid grid-cols-[1fr_9.5rem_auto] items-stretch gap-2 max-sm:grid-cols-[1fr_auto]">
                  <BoxInput
                    label={`Line item ${String(i + 1).padStart(2, "0")}`}
                    value={l.label}
                    onChange={(e) => update(l.id, { label: e.target.value })}
                    className="max-sm:col-span-2"
                  />
                  <BoxInput
                    label="Amount (PKR)"
                    inputMode="numeric"
                    value={l.amount.toLocaleString("en-PK")}
                    onChange={(e) => update(l.id, { amount: toNumber(e.target.value) })}
                  />
                  <button
                    type="button"
                    onClick={() => setLines((ls) => ls.filter((x) => x.id !== l.id))}
                    disabled={lines.length === 1}
                    className="min-h-11 min-w-11 border border-line bg-white text-lg hover:border-ink disabled:text-muted"
                    aria-label={`Remove ${l.label || `line item ${i + 1}`}`}
                  >
                    <span aria-hidden>×</span>
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setLines((ls) => [...ls, { id: `${uid}-${ls.length + 1}-${Date.now()}`, label: "", amount: 0 }])}
                className="inline-flex min-h-11 items-center gap-2 self-start text-sm font-bold hover:underline"
              >
                <span aria-hidden>+</span> Add line item
              </button>
              <BoxInput label="Inclusions" placeholder="What the price includes" value={inclusions} onChange={(e) => setInclusions(e.target.value)} />
              <div className="grid gap-3 sm:grid-cols-2">
                <BoxInput label="Valid through" type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
                <BoxInput
                  label="Protected advance (%)"
                  inputMode="numeric"
                  value={String(advancePct)}
                  onChange={(e) => setAdvancePct(Math.min(100, toNumber(e.target.value)))}
                />
              </div>
              <BoxInput label="Terms" placeholder="Anything the client should know" value={terms} onChange={(e) => setTerms(e.target.value)} />
            </fieldset>

            {error && (
              <p role="alert" className="mt-6 border-[1.5px] border-error bg-rev-pink p-3 font-bold text-error">
                {error}
              </p>
            )}
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-end lg:mt-auto lg:pt-12">
              {revisions.length > 0 && (
                <ButtonLink href={`/partner/requests/${request.id}/revisions`} variant="secondary" className="lg:hidden">
                  View revision history
                </ButtonLink>
              )}
              <Button type="submit" disabled={total === 0 || sending} loading={sending} loadingLabel="Sending…" className="tnum sm:min-w-60">
                Send {pkr(total)} quote
              </Button>
            </div>
          </form>
        </Card>

        <Card title="Quote PDF preview" className="flex flex-col" bodyClassName="flex flex-1 flex-col gap-5">
          <article aria-label={`Quote revision ${revisionNo} preview`} className="border border-line bg-paper p-4 text-[15px] leading-snug tnum">
            <p className="text-sm font-bold">{vendorName}</p>
            <Display as="h3" className="mt-4 text-[2rem]">
              Quote · Revision {revisionNo}
            </Display>
            <p className="mt-6">
              Event: {request.event} · {request.date}
            </p>
            <dl className="mt-4 grid max-w-sm grid-cols-[1fr_auto] gap-x-6">
              {lines.map((l) => (
                <div key={l.id} className="contents">
                  <dt>{l.label || "Untitled item"}</dt>
                  <dd className="text-right">{pkr(l.amount)}</dd>
                </div>
              ))}
            </dl>
            <dl className="mt-4 grid max-w-sm grid-cols-[1fr_auto] gap-x-6">
              <dt>Total</dt>
              <dd className="text-right font-bold">{pkr(total)}</dd>
              <dt>Advance due ({advancePct}%)</dt>
              <dd className="text-right">{pkr(advance)}</dd>
            </dl>
            {(inclusions || validUntil || terms) && (
              <p className="mt-4 text-sm text-muted">
                {[inclusions, validUntil && `Valid through ${validUntil}`, terms].filter(Boolean).join(". ")}.
              </p>
            )}
          </article>

          {revisions.length > 0 && <RevisionHistory revisions={revisions} className="hidden lg:block" />}

          <Button type="button" variant="secondary" onClick={() => window.print()} className="no-print w-full sm:w-48">
            Download PDF
          </Button>
        </Card>
      </div>
    </>
  );
}
