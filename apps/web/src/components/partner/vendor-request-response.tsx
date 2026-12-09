"use client";

import { useActionState } from "react";
import { Button, Card, Field, Input, Select, Textarea } from "@/components/ui";
import { respondToManagedRequest, type PartnerState } from "@/app/actions/partner";

export function VendorRequestResponse({
  itemId,
  readOnly,
  currentCostMinor,
}: {
  itemId: string;
  readOnly: boolean;
  currentCostMinor: string | null;
}) {
  const [state, action, pending] = useActionState(respondToManagedRequest, {} as PartnerState);

  if (readOnly) {
    return (
      <Card title="Response">
        <p className="text-muted">This request is read-only because the plan is no longer accepting vendor responses.</p>
        {currentCostMinor && <p className="mt-3 font-bold">Vendor cost shared with Mehflix: PKR {Math.round(Number(currentCostMinor) / 100).toLocaleString("en-PK")}</p>}
      </Card>
    );
  }

  return (
    <Card title="Respond to the Mehflix team">
      <form action={action} className="flex flex-col gap-4">
        <input type="hidden" name="itemId" value={itemId} />
        <Field label="Availability" htmlFor="vendor-availability">
          <Select id="vendor-availability" name="available" defaultValue="true" required>
            <option value="true">Available</option>
            <option value="false">Not available</option>
          </Select>
        </Field>
        <Field label="Your cost to Mehflix (PKR)" htmlFor="vendor-price" hint="This price is shared with the Mehflix team, not the customer.">
          <Input
            id="vendor-price"
            name="price"
            type="number"
            min="0"
            step="0.01"
            defaultValue={currentCostMinor ? (Number(currentCostMinor) / 100).toFixed(2) : ""}
          />
        </Field>
        <Field label="Note for the Mehflix team" htmlFor="vendor-note">
          <Textarea id="vendor-note" name="note" maxLength={1000} />
        </Field>
        <p role="status" aria-live="polite" className={state.error ? "text-sm font-bold text-error" : "text-sm font-bold text-success"}>
          {state.error ?? state.info ?? ""}
        </p>
        <Button type="submit" loading={pending} loadingLabel="Sending…" className="self-start">
          Send response
        </Button>
      </form>
    </Card>
  );
}
