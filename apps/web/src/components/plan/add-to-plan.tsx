"use client";

import Link from "next/link";
import { useActionState } from "react";
import { addToPlan, type FormState } from "@/app/actions/plan";
import { Button, Field, Select, Textarea } from "@/components/ui";

/** "Add to my plan" on a vendor profile. Works without signing in (the plan lives in a signed cookie). */
export function AddToPlan({
  vendorId,
  slug,
  sessions,
  inPlan,
  compact,
}: {
  vendorId: string;
  slug: string;
  sessions: { key: string; name: string; date: string }[];
  inPlan: boolean;
  compact?: boolean;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(addToPlan, {});
  const added = inPlan || state.ok;
  const id = compact ? "atp-m" : "atp";

  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="vendorId" value={vendorId} />
      <input type="hidden" name="slug" value={slug} />
      {!compact && sessions.length > 1 && (
        <Field label="For which day?" htmlFor={`${id}-session`}>
          <Select id={`${id}-session`} name="sessionKey" defaultValue="">
            <option value="">All days / not sure</option>
            {sessions.map((s) => (
              <option key={s.key} value={s.key}>
                {s.name} ({s.date})
              </option>
            ))}
          </Select>
        </Field>
      )}
      {!compact && (
        <Field label="Note for our team (optional)" htmlFor={`${id}-notes`}>
          <Textarea id={`${id}-notes`} name="notes" maxLength={300} className="min-h-20" placeholder="e.g. the gold package, or a menu with BBQ" />
        </Field>
      )}
      <Button type="submit" size="lg" className="w-full" loading={pending} loadingLabel="Adding…" variant={added ? "secondary" : "primary"}>
        {added ? (compact ? "In your plan ✓" : "Update in my plan") : "Add to my plan"}
      </Button>
      <p role="status" className={state.error ? "text-sm text-error" : "text-sm"}>
        {state.error ??
          (added ? (
            <>
              {state.info ?? "In your plan."}{" "}
              <Link href="/plan" className="font-bold underline">
                View my plan
              </Link>
            </>
          ) : (
            ""
          ))}
      </p>
    </form>
  );
}
