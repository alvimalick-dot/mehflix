import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ActionBar,
  ActionLink,
  CallSheetCard,
  SheetNote,
  ShowHeader,
  StateLinks,
  VendorViewBar,
  WhatsAppPreview,
} from "@/components/showday";
import { VendorAckView } from "@/components/showday/vendor-view";
import { eventById } from "@/lib/mock";
import { callSheetsForEvent, revisionOf } from "@/lib/mock-showday";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Vendor call sheets" };

type View = "sheet" | "share" | "vendor";

export default async function CallSheetsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ sheet?: string; rev?: string; view?: string; ack?: string }>;
}) {
  const { id } = await params;
  const q = await searchParams;
  const event = eventById(id);
  if (!event) notFound();

  const sheets = callSheetsForEvent(id);
  if (sheets.length === 0) {
    return (
      <div>
        <ShowHeader back={{ href: `/host/events/${id}`, label: "Event run sheet" }} title="Vendor call sheets" subtitle={event.name} />
        <div className="border-[1.5px] border-ink bg-white p-5">
          <span aria-hidden className="mb-4 block h-0.75 w-6 bg-gel" />
          <p className="font-bold">No call sheets yet</p>
          <p className="mt-1 text-muted">Call sheets appear here once a vendor is booked for a cue.</p>
        </div>
      </div>
    );
  }

  const sheet = sheets.find((s) => s.id === q.sheet) ?? sheets[0]!;
  const revision = revisionOf(sheet, q.rev);
  const view: View = q.view === "share" || q.view === "vendor" ? q.view : "sheet";
  const base = `/host/events/${id}`;
  const url = (p: Record<string, string | number | undefined>) => {
    const sp = new URLSearchParams();
    sp.set("sheet", sheet.id);
    for (const [k, v] of Object.entries(p)) if (v !== undefined) sp.set(k, String(v));
    return `${base}/call-sheets?${sp.toString()}`;
  };
  const changed = Boolean(revision.change);

  const stateItems = sheet.revisions.flatMap((r) => {
    const items = [
      { key: `sheet-${r.n}`, label: r.change ? `Updated call sheet · Rev ${r.n}` : `Vendor call sheet · Rev ${r.n}`, href: url({ rev: r.n }) },
      { key: `share-${r.n}`, label: `Share preview · Rev ${r.n}`, href: url({ rev: r.n, view: "share" }) },
    ];
    if (r.change) {
      items.push(
        { key: `vendor-${r.n}`, label: "Vendor acknowledgement", href: url({ rev: r.n, view: "vendor" }) },
        { key: `ack-${r.n}`, label: "Revision acknowledged", href: url({ rev: r.n, view: "vendor", ack: 1 }) },
      );
    }
    return items;
  });
  const activeKey = view === "vendor" ? `${q.ack ? "ack" : "vendor"}-${revision.n}` : `${view}-${revision.n}`;
  const states = stateItems.length > 2 ? <StateLinks label="Call sheet states" items={stateItems} active={activeKey} /> : null;

  /* ---------------- Recipient's view (host preview) ---------------- */
  if (view === "vendor") {
    return (
      <div>
        <VendorViewBar />
        <VendorAckView
          sheet={sheet}
          revision={revision}
          acknowledged={Boolean(q.ack)}
          ackHref={url({ rev: revision.n, view: "vendor", ack: 1 })}
          back={{ href: `${base}/show-day?state=acknowledged`, label: "Show-day" }}
          done={{ href: `${base}/show-day?state=acknowledged`, label: "Return to Show-day" }}
          printHref={`/print/call-sheet/${sheet.id}?rev=${revision.n}`}
        />
        {states}
      </div>
    );
  }

  /* ---------------- WhatsApp share preview ---------------- */
  if (view === "share") {
    return (
      <div className="md:pb-10">
        <ShowHeader
          back={{ href: url({ rev: revision.n }), label: "Call sheet" }}
          title="Share preview"
          subtitle={`${sheet.vendor} · Vendor-only message · Revision ${revision.n}`}
        />
        <WhatsAppPreview lines={revision.whatsapp} />
        <p className="mt-6 text-muted md:mt-9">
          {changed
            ? "Preview only. You can try the recipient’s acknowledgement without sending a message."
            : "Preview only. No WhatsApp message is sent from this prototype."}
        </p>
        <ActionBar className="md:mt-16">
          {changed ? (
            <ActionLink href={url({ rev: revision.n, view: "vendor" })}>Preview vendor view</ActionLink>
          ) : (
            <ActionLink href={url({ rev: revision.n })}>Back to call sheet</ActionLink>
          )}
        </ActionBar>
        {states}
      </div>
    );
  }

  /* ---------------- Call sheet ---------------- */
  return (
    <div className="md:pb-10">
      <ShowHeader
        back={
          changed
            ? { href: `${base}/show-day?state=updated`, label: "Show-day" }
            : { href: `/host/bookings/${sheet.bookingId}`, label: "Booking" }
        }
        title="Vendor call sheet"
        subtitle={revision.change ?? `Booking ${sheet.bookingId} · ${sheet.vendor}`}
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,730px)_minmax(0,1fr)]">
        <CallSheetCard sheet={sheet} revision={revision} highlight />
        <div className="flex flex-col gap-5">
          {changed ? (
            <SheetNote
              tone="blue"
              title="Acknowledgement needed"
              body={`Request acknowledgement for Revision ${revision.n}. Only venue, cue, contact, and requirements are shared.`}
            />
          ) : (
            <SheetNote
              tone="plain"
              title="Vendor-only preview"
              body="Internal budget, other vendors, and private notes are not shared."
            />
          )}
          {sheets.length > 1 && (
            <nav aria-label="Call sheets for this event" className="no-print hidden lg:block">
              <p className="text-sm font-bold">Call sheets for this event</p>
              <ul className="mt-2 border-[1.5px] border-ink bg-white">
                {sheets.map((s) => {
                  const r = s.revisions[s.revisions.length - 1]!;
                  const active = s.id === sheet.id;
                  return (
                    <li key={s.id} className="border-b border-line last:border-b-0">
                      <Link
                        href={`${base}/call-sheets?sheet=${s.id}`}
                        aria-current={active ? "page" : undefined}
                        className={cn("flex min-h-11 items-center gap-3 px-3 py-2 text-sm hover:bg-paper", active && "bg-paper")}
                      >
                        <span className="w-12 font-bold tnum">{r.callTime}</span>
                        <span className="flex-1">
                          <span className="block font-bold">{s.vendor}</span>
                          <span className="text-muted">
                            {s.cue} · Revision {r.n}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          )}
        </div>
      </div>

      <ActionBar className="md:mt-12">
        <ActionLink href={url({ rev: revision.n, view: "share" })}>{changed ? "Preview WhatsApp" : "Preview share"}</ActionLink>
        <ActionLink href={`/print/call-sheet/${sheet.id}?rev=${revision.n}`} variant="secondary">
          Print view
        </ActionLink>
      </ActionBar>
      {states}
    </div>
  );
}
