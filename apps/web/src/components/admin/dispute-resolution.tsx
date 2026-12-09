"use client";

import { useState } from "react";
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
}: {
  caseId: string;
  advance: number;
  resolved?: boolean;
  outcomes: string[];
  rules: [string, string][];
}) {
  const [outcome, setOutcome] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(resolved ? "This case is resolved." : null);
  const [confirm, setConfirm] = useState<"refund" | "resolve" | null>(null);
  const [closed, setClosed] = useState(!!resolved);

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
            onClick={() => {
              setError(null);
              setNotice(`Evidence requested from both parties for #${caseId}. Status: Awaiting evidence.`);
            }}
          >
            Request evidence
          </button>
          <button type="button" className={outlineButton} onClick={() => setConfirm("refund")}>
            Approve refund
          </button>
          <Button onClick={resolve}>Resolve dispute</Button>
        </div>
      )}

      <div className="mt-8 border-t border-line pt-4">
        <h3 className="text-sm font-bold">Refund rules</h3>
        <KeyValue items={rules} className="mt-1 text-sm" />
      </div>

      <ConfirmDialog
        open={confirm === "refund"}
        title={`Refund ${pkr(advance)}?`}
        body="The protected advance returns to the customer's original payment method within 5–7 working days. The vendor is notified."
        confirmLabel="Confirm refund"
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          setClosed(true);
          setNotice(`Refund of ${pkr(advance)} approved for #${caseId}. Case resolved and logged.`);
        }}
      >
        <BoxStatic label="Protected advance">{pkr(advance)}</BoxStatic>
      </ConfirmDialog>

      <ConfirmDialog
        open={confirm === "resolve"}
        title={`Resolve #${caseId}?`}
        body="Both parties are notified and the case closes. This is recorded in the audit log."
        confirmLabel="Resolve dispute"
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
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
