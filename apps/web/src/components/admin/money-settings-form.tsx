"use client";

import { useActionState } from "react";
import { setAdvancePercent, setManagementFee } from "@/app/actions/admin";
import { Button } from "@/components/ui";
import { ActionNotice, BoxInput } from "./fields";

function SettingForm({
  action,
  name,
  label,
  defaultValue,
  hint,
}: {
  action: typeof setManagementFee;
  name: string;
  label: string;
  defaultValue: string;
  hint: string;
}) {
  const [state, dispatch, pending] = useActionState(action, {});
  return (
    <form action={dispatch} className="grid gap-3 border border-ink/15 bg-white p-4">
      <BoxInput id={`setting-${name}`} name={name} label={label} inputMode="decimal" required defaultValue={defaultValue} />
      <p className="text-sm text-ink/70">{hint}</p>
      <div>
        <Button type="submit" loading={pending} loadingLabel="Saving…">
          Save
        </Button>
      </div>
      {state.error && <ActionNotice tone="error">{state.error}</ActionNotice>}
      {state.done && state.info && <ActionNotice>{state.info}</ActionNotice>}
    </form>
  );
}

export function MoneySettingsForms({ advancePercent, managementFeeMinor }: { advancePercent: number | null; managementFeeMinor: number | null }) {
  return (
    <div className="grid max-w-xl gap-6">
      <SettingForm
        action={setManagementFee}
        name="rupees"
        label="Full-management fee (Rs)"
        defaultValue={managementFeeMinor === null ? "" : String(managementFeeMinor / 100)}
        hint={
          managementFeeMinor === null
            ? "Not set: customers can't choose full management until you set it."
            : "A fixed amount added to managed plans and paid in full with the booking amount. Changes apply to proposals sent from now on."
        }
      />
      <SettingForm
        action={setAdvancePercent}
        name="percent"
        label="Booking amount (%)"
        defaultValue={advancePercent === null ? "20" : String(advancePercent)}
        hint="What customers pay Mehflix to book. Mehflix's commission comes out of it, so it can't be lower than any vendor's commission."
      />
    </div>
  );
}
