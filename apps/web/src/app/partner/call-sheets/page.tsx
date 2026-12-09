import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, StateStrip } from "@/components/ui";
import { CuePill } from "@/components/showday";
import { eventDate, partnerCallSheets } from "@/lib/mock-showday";

export const metadata: Metadata = { title: "Call sheets" };

export default function PartnerCallSheetsPage() {
  const sheets = partnerCallSheets();
  return (
    <div>
      <PageHeader
        crumbs={[{ label: "Dashboard", href: "/partner" }, { label: "Call sheets" }]}
        title="Call sheets"
        subtitle={`Sonic Craft PK · ${sheets.length} upcoming`}
      />

      <ul className="border-[1.5px] border-ink bg-white">
        {sheets.map((s) => {
          const r = s.revisions[s.revisions.length - 1]!;
          const needsAck = Boolean(r.change);
          return (
            <li key={s.id} className="border-b-[1.5px] border-ink last:border-b-0">
              <Link
                href={`/partner/call-sheets/${s.id}`}
                className="group grid grid-cols-[64px_1fr] items-center gap-x-4 gap-y-2 px-4 py-4 hover:bg-paper md:grid-cols-[96px_1fr_auto] md:px-5"
              >
                <span className="self-start font-bold tnum md:self-center">{r.callTime}</span>
                <span>
                  <span className="block font-bold group-hover:underline">
                    {s.event} · {s.cue}
                  </span>
                  <span className="block text-sm text-muted tnum">
                    {eventDate[s.eventId]} · {s.venue}
                  </span>
                  <span className="block text-sm text-muted tnum">
                    Booking {s.bookingId} · Revision {r.n} · Updated {r.updated}
                  </span>
                </span>
                <span className="col-start-2 md:col-start-3">
                  {needsAck ? (
                    <CuePill status="at-risk" label={`Acknowledge revision ${r.n}`} />
                  ) : (
                    <CuePill status="complete" label="Up to date" />
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      <StateStrip
        empty="No call sheets yet. They appear once a host books you for a cue."
        error="Call sheets didn’t load. Check your connection and try again."
        emptyAction="Back to dashboard"
      />
    </div>
  );
}
