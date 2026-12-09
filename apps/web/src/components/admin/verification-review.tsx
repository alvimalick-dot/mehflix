"use client";

import { useState } from "react";
import { Button, Display, TrustBand } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { Verification } from "@/lib/mock-admin";
import { ConfirmDialog } from "./confirm-dialog";
import { ActionNotice, BoxSelect, BoxStatic, BoxTextarea, dangerButton, outlineButton } from "./fields";

type Decision = "approve" | "reject" | null;

export function VerificationReview({ v, reasons }: { v: Verification; reasons: string[] }) {
  const [doc, setDoc] = useState(Math.min(1, v.docs.length - 1));
  const [reason, setReason] = useState(reasons[0]!);
  const [note, setNote] = useState("Ask for a legible registration copy.");
  const [dialog, setDialog] = useState<Decision>(null);
  const [outcome, setOutcome] = useState<{ text: string; tier?: "listed" | "verified" } | null>(null);

  const current = v.docs[doc]!;
  const docLabel = `Document ${String(doc + 1).padStart(2, "0")} / ${String(v.docs.length).padStart(2, "0")}`;
  const done = outcome !== null;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1.4fr_1fr]">
      {/* Document viewer */}
      <section aria-labelledby="doc-viewer" className="border border-line bg-white p-4">
        <Display as="h2" className="text-xl md:text-[1.6rem]">
          <span id="doc-viewer">Document viewer</span>
        </Display>
        <figure
          className="mt-5 flex min-h-75 flex-col border border-line bg-paper/70 p-6 md:min-h-113.5"
          aria-label={`${current.kind}, ${docLabel}`}
        >
          <p className="text-xs font-bold">{current.kind}</p>
          <p className="mt-2 font-display text-[2rem] leading-tight">{current.title}</p>
          <div className="mt-8 flex flex-col gap-5 text-muted">
            {current.lines.map((l) => (
              <p key={l} className="whitespace-pre-line tnum">
                {l}
              </p>
            ))}
            <p className="tnum" aria-live="polite">
              {docLabel}
            </p>
          </div>
        </figure>
        <div className="mt-8 flex justify-between gap-3">
          <button
            type="button"
            className={cn(outlineButton, "min-w-28")}
            disabled={doc === 0}
            onClick={() => setDoc((d) => d - 1)}
          >
            Previous
          </button>
          <button
            type="button"
            className={cn(outlineButton, "min-w-36")}
            disabled={doc === v.docs.length - 1}
            onClick={() => setDoc((d) => d + 1)}
          >
            Next document
          </button>
        </div>
      </section>

      {/* Outcome */}
      <section aria-labelledby="outcome" className="border border-line bg-white p-4">
        <Display as="h2" className="text-xl md:text-[1.6rem]">
          <span id="outcome">Review outcome</span>
        </Display>
        <div className="mt-5 flex flex-col gap-3">
          {v.flag ? (
            <p className="inline-flex min-h-11 items-center gap-2 self-start border border-line px-6 text-sm font-bold">
              <span aria-hidden>⚑</span> {v.flag}
            </p>
          ) : (
            <p className="text-sm text-muted">No duplicate flags.</p>
          )}
          {v.matchedListing && <BoxStatic label="Matched listing">{v.matchedListing}</BoxStatic>}
          <BoxStatic label="Current trust tier">
            <span className="mt-1 inline-block">
              <TrustBand tier={outcome?.tier ?? v.currentTier} size="sm" />
            </span>
          </BoxStatic>
          <BoxSelect id="reason" label="Canned reasons" value={reason} onChange={(e) => setReason(e.target.value)} disabled={done}>
            {reasons.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </BoxSelect>
          <BoxTextarea id="note" label="Reviewer note" value={note} onChange={(e) => setNote(e.target.value)} disabled={done} />
        </div>

        {outcome ? (
          <div className="mt-8">
            <ActionNotice>{outcome.text}</ActionNotice>
          </div>
        ) : (
          <div className="mt-12 flex flex-col gap-5">
            <button
              type="button"
              className={outlineButton}
              onClick={() =>
                setOutcome({ text: `Asked ${v.submittedBy} for more information: “${note || reason}”. The SLA clock is paused.` })
              }
            >
              Request more info
            </button>
            <div className="grid grid-cols-2 gap-4">
              <button type="button" className={dangerButton} onClick={() => setDialog("reject")}>
                Reject
              </button>
              <Button onClick={() => setDialog("approve")} className="text-base">
                Approve
              </Button>
            </div>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={dialog === "approve"}
        title={`Approve ${v.vendor}?`}
        body="This changes the trust tier from Listed to Verified and notifies the vendor."
        confirmLabel="Confirm approval"
        onClose={() => setDialog(null)}
        onConfirm={() => {
          setDialog(null);
          setOutcome({ text: `${v.vendor} is now Verified. ${v.submittedBy} has been notified.`, tier: "verified" });
        }}
      >
        <BoxStatic label="Decision">Approve identity and business registration</BoxStatic>
      </ConfirmDialog>

      <ConfirmDialog
        open={dialog === "reject"}
        title={`Reject ${v.vendor}?`}
        body="The vendor stays Listed, cannot transact, and receives the reason below."
        confirmLabel="Confirm rejection"
        tone="danger"
        onClose={() => setDialog(null)}
        onConfirm={() => {
          setDialog(null);
          setOutcome({ text: `Rejected: ${reason}. ${v.submittedBy} has been notified and can resubmit.`, tier: "listed" });
        }}
      >
        <div className="flex flex-col gap-3">
          <BoxStatic label="Reason sent to vendor">{reason}</BoxStatic>
          {note && <BoxStatic label="Reviewer note">{note}</BoxStatic>}
        </div>
      </ConfirmDialog>
    </div>
  );
}
