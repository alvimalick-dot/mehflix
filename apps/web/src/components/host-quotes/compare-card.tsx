import Link from "next/link";
import { buttonClass, Display, TrustBand } from "@/components/ui";
import { cn, pkr, pkrDelta } from "@/lib/cn";
import { latestRevision } from "@/lib/mock-host-bookings";
import type { HostQuote } from "@/lib/types/host";
import { acceptQuote } from "@/app/actions/host";
import { ActionButton } from "./action-button";
import { DeclineButton } from "./decline-button";

export const revisionTone = (n: number) => ["bg-white", "bg-rev-blue", "bg-rev-pink", "bg-rev-yellow"][(n - 1) % 4]!;

const STEP_Y = 29;
const STEP_X = 7;

/**
 * A vendor's quote as a stack of working papers: earlier revisions show only
 * their header strip, the latest revision is the full paper on top.
 */
export function CompareStack({ quote, showAccept = true, live = false }: { quote: HostQuote; showAccept?: boolean; live?: boolean }) {
  const revs = quote.revisions;
  const latest = latestRevision(quote);
  const depth = revs.length - 1;
  const prev = revs[revs.length - 2];
  return (
    <div className="relative" style={{ paddingTop: depth * STEP_Y, paddingLeft: depth * STEP_X }}>
      {revs.slice(0, -1).map((r, i) => (
        <div
          key={r.n}
          aria-hidden
          className={cn("absolute right-0 bottom-0 border-[1.5px] border-ink", revisionTone(r.n))}
          style={{ top: i * STEP_Y, left: i * STEP_X }}
        >
          <div className="flex h-6.75 items-center justify-between px-2.5 text-sm font-bold tnum">
            <span>Revision {r.n}</span>
            <span className="lg:hidden">{pkr(r.price)}</span>
          </div>
        </div>
      ))}
      <article className={cn("relative border-[1.5px] border-ink px-2.5 pb-4", revisionTone(latest.n))} aria-label={`${quote.vendor}, revision ${latest.n}`}>
        <div className="flex h-6.75 items-center justify-between border-b-[1.5px] border-ink text-sm font-bold tnum">
          <span>Revision {latest.n}</span>
          <span className="lg:hidden">{pkr(latest.price)}</span>
        </div>
        <div className="px-0.5">
          <Display as="h2" className="mt-4 text-[1.75rem]">
            {quote.vendor}
          </Display>
          <p className="mt-1 hidden font-display text-[2.4rem] tnum lg:block">{pkr(latest.price)}</p>
          {latest.delta !== undefined && prev ? (
            <p className="mt-2 text-sm font-bold tnum">
              {pkrDelta(latest.delta)} vs revision {prev.n}
            </p>
          ) : (
            <p className="mt-2 text-sm font-bold">Original quote</p>
          )}
          <p className="mt-3">{quote.scope}</p>
          <p className="mt-2 text-sm text-muted tnum">
            Valid to {quote.validUntil}
            <span aria-hidden> · </span>
            <span className="sr-only">, </span>
            {quote.responseTime}
          </p>
          <TrustBand tier={quote.tier} className="mt-4" />
          {showAccept && live && quote.status === "open" && (
            <ActionButton
              action={acceptQuote.bind(null, quote.id)}
              className={buttonClass("primary", "md", "mt-5 w-full")}
              pendingLabel="Accepting…"
              messageClassName="mt-2"
            >
              Accept quote
            </ActionButton>
          )}
          {showAccept && live && quote.status === "accepted" && (
            <Link href="/host/bookings" className={buttonClass("secondary", "md", "mt-5 w-full")}>
              Accepted · view bookings
            </Link>
          )}
          {showAccept && !live && (
            <Link href={`/host/checkout?quote=${quote.id}`} className={buttonClass("primary", "md", "mt-5 w-full")}>
              Accept quote
            </Link>
          )}
        </div>
      </article>
      {revs.length > 1 && (
        <p className="sr-only">
          Earlier revisions: {revs.slice(0, -1).map((r) => `Revision ${r.n}, ${pkr(r.price)}`).join("; ")}.
        </p>
      )}
    </div>
  );
}

export function CompareActions({ quote }: { quote: HostQuote }) {
  return (
    <div className="mt-4 flex flex-col gap-3 pl-0 lg:pl-4">
      <div className="grid grid-cols-2 gap-3">
        <Link href={`/host/inbox?thread=${quote.vendorSlug}`} className={buttonClass("secondary", "md", "px-3")}>
          Ask a question
        </Link>
        <DeclineButton vendor={quote.vendor} />
      </div>
      {quote.revisions.length > 1 && (
        <Link href={`/host/quotes/${quote.id}`} className={buttonClass("secondary", "md")}>
          View revision changes
        </Link>
      )}
    </div>
  );
}
