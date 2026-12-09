"use client";

import { startTransition, useActionState, useState } from "react";
import { updateDispute, type DisputeInput } from "@/app/actions/admin";
import { Button, Display, KeyValue } from "@/components/ui";
import { pkr } from "@/lib/cn";
import { ConfirmDialog } from "./confirm-dialog";
import { ActionNotice, BoxSelect, BoxStatic, BoxTextarea, outlineButton } from "./fields";

export function DisputeResolution({
  caseId,
  advance,
  resolved,
  outcomes,
  rules,
  disputeId,
  refund,
  closedNote,
}: {
  caseId: string;
  /** Protected advance in whole rupees; null when the API doesn't expose it. */
  advance: number | null;
  resolved?: boolean;
  outcomes: string[];
  rules: [string, string][];
  /** Live dispute (API id): actions go to the API. Without it the screen is simulated (demo data). */
  disputeId?: string;
  /** Payment the refund goes to (live only); null when the API doesn't give admins the booking's payments. */
  refund?: { paymentId: string; refundableMinor: number; advance: number } | null;
  /** Message shown for a closed case (e.g. the recorded resolution). */
  closedNote?: string;
}) {
  const live = !!disputeId;
  const [outcome, setOutcome] = useState("");
  const [note, setNote] = useState("");
  const [localError, setError] = useState<string | null>(null);
  const [localNotice, setNotice] = useState<string | null>(resolved ? (closedNote ?? "This case is resolved.") : null);
  const [confirm, setConfirm] = useState<"refund" | "resolve" | null>(null);
  const [localClosed, setClosed] = useState(!!resolved);

  const [state, dispatch, pending] = useActionState(updateDispute, {});
  function send(input: DisputeInput) {
    setError(null);
    setNotice(null);
    startTransition(() => dispatch(input));
  }
  const error = localError ?? (live ? (state.error ?? null) : null);
  const notice = live ? (state.info ?? localNotice) : localNotice;
  const closed = localClosed || (live && !!state.done);
  const refundAmount = live ? (refund?.advance ?? null) : advance;

  function resolve() {
    if (!outcome) {
      setError("Choose an outcome before resolving the dispute.");
      return;
    }
    if (!note.trim()) {
      setError("Record the reasoning for the audit log.");
      return;
    }
    setError(null);
    setConfirm("resolve");
  }

  return (
    <section aria-labelledby="resolution" className="border border-line bg-white p-4">
      <Display as="h2" className="text-xl md:text-[1.6rem]">
        <span id="resolution">Resolution</span>
      </Display>
      <div className="mt-5 flex flex-col gap-3">
        <BoxSelect
          id="outcome"
          label="Resolution type"
          value={outcome}
          onChange={(e) => setOutcome(e.target.value)}
          disabled={closed}
          aria-invalid={error?.startsWith("Choose") || undefined}
        >
          <option value="" disabled>
            Choose an outcome
          </option>
          {outcomes.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </BoxSelect>
        <BoxTextarea
          id="internal-note"
          label="Internal note"
          placeholder="Record the reasoning for the audit log."
          value={note}
          onChange={(e) => setNote(e.target.value)}
          disabled={closed}
        />
      </div>

      {error && (
        <div className="mt-4">
          <ActionNotice tone="error">{error}</ActionNotice>
        </div>
      )}
      {notice && (
        <div className="mt-4">
          <ActionNotice>{notice}</ActionNotice>
        </div>
      )}

      {!closed && (
        <div className="mt-10 flex flex-col gap-5">
          <button
            type="button"
            className={outlineButton}
            disabled={pending}
            onClick={() => {
              if (live) return send({ kind: "evidence", disputeId: disputeId! });
              setError(null);
              setNotice(`Evidence requested from both parties for #${caseId}. Status: Awaiting evidence.`);
            }}
          >
            Request evidence
          </button>
          <button
            type="button"
            className={outlineButton}
            disabled={pending}
            onClick={() => {
              if (live && (!refund || refund.refundableMinor <= 0)) {
                setNotice(null);
                setError(
                  refund
                    ? "This payment has already been fully refunded."
                    : "Refunds need the booking’s payment record, which the admin API doesn’t return yet. Resolve the case and refund from the payments console.",
                );
                return;
              }
              setError(null);
              setConfirm("refund");
            }}
          >
            Approve refund
          </button>
          <Button onClick={resolve} disabled={pending}>
            {pending ? "Saving…" : "Resolve dispute"}
          </Button>
        </div>
      )}

      <div className="mt-8 border-t border-line pt-4">
        <h3 className="text-sm font-bold">Refund rules</h3>
        <KeyValue items={rules} className="mt-1 text-sm" />
      </div>

      <ConfirmDialog
        open={confirm === "refund"}
        title={refundAmount === null ? "Refund the protected advance?" : `Refund ${pkr(refundAmount)}?`}
        body="The protected advance returns to the customer's original payment method within 5–7 working days. The vendor is notified."
        confirmLabel="Confirm refund"
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          if (live && refund) {
            return send({ kind: "refund", disputeId: disputeId!, paymentId: refund.paymentId, amountMinor: refund.refundableMinor, note });
          }
          setClosed(true);
          setNotice(`Refund of ${refundAmount === null ? "the advance" : pkr(refundAmount)} approved for #${caseId}. Case resolved and logged.`);
        }}
      >
        <BoxStatic label="Protected advance">{refundAmount === null ? "Not available" : pkr(refundAmount)}</BoxStatic>
      </ConfirmDialog>

      <ConfirmDialog
        open={confirm === "resolve"}
        title={`Resolve #${caseId}?`}
        body="Both parties are notified and the case closes. This is recorded in the audit log."
        confirmLabel="Resolve dispute"
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          if (live) return send({ kind: "resolve", disputeId: disputeId!, outcome, note });
          setClosed(true);
          setNotice(`Resolved #${caseId}: ${outcome}.`);
        }}
      >
        <div className="flex flex-col gap-3">
          <BoxStatic label="Outcome">{outcome}</BoxStatic>
          <BoxStatic label="Internal note">{note}</BoxStatic>
        </div>
      </ConfirmDialog>
    </section>
  );
}
