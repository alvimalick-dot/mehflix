"use client";

import { useActionState } from "react";
import { setVendorCommission } from "@/app/actions/admin";
import { Button } from "@/components/ui";
import { ActionNotice, BoxInput } from "./fields";

export function formatCommission(bps: number | null | undefined): string {
  if (bps === null || bps === undefined) return "Not set";
  return `${(bps / 100).toFixed(2).replace(/\.?0+$/, "")}%`;
}

/** Super admins set each vendor's commission; a vendor without one isn't shown to customers. */
export function CommissionForm({ vendorId, vendor, commissionBps }: { vendorId: string; vendor: string; commissionBps: number | null }) {
  const [state, action, pending] = useActionState(setVendorCommission, {});
  const id = `commission-${vendorId}`;
  return (
    <form action={action} className="grid gap-3 border border-ink/15 bg-white p-4" aria-label={`Commission for ${vendor}`}>
      <div>
        <h2 className="text-base font-bold">Mehflix commission</h2>
        <p className="text-sm text-ink/70">
          Current: <strong>{formatCommission(commissionBps)}</strong>
          {commissionBps === null && " — customers can't see or book this vendor until a commission is set."}
        </p>
        <p className="text-sm text-ink/70">
          Taken out of the customer's advance, so it can't be more than the advance percent. Changes apply to proposals sent from now on.
        </p>
      </div>
      <input type="hidden" name="vendorId" value={vendorId} />
      <BoxInput
        id={id}
        name="percent"
        label="Commission (%)"
        inputMode="decimal"
        required
        defaultValue={commissionBps === null ? "" : String(commissionBps / 100)}
        placeholder="10"
      />
      <div>
        <Button type="submit" loading={pending} loadingLabel="Saving…">
          Save commission
        </Button>
      </div>
      {state.error && <ActionNotice tone="error">{state.error}</ActionNotice>}
      {state.done && state.info && <ActionNotice>{state.info}</ActionNotice>}
    </form>
  );
}
