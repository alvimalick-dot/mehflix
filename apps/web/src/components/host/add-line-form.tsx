"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import type { HostActionState } from "@/app/actions/host";
import { Button, ButtonLink, Field, Input, Select, Textarea } from "@/components/ui";
import { vendorSlots } from "@/lib/mock-host";

const DEMO_DAYS = [
  { value: "18 February", label: "18 February" },
  { value: "19 February", label: "19 February" },
];

/**
 * Add a run-sheet line. With `action` (API events) it saves an event session;
 * without it (demo events) it validates locally and returns to the run sheet.
 */
export function AddLineForm({
  eventId,
  days,
  action,
}: {
  eventId: string;
  days?: { value: string; label: string }[];
  action?: (prev: HostActionState, form: FormData) => Promise<HostActionState>;
}) {
  const router = useRouter();
  const [localError, setLocalError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [state, formAction, pending] = useActionState(action ?? (async (s: HostActionState) => s), {});
  const back = `/host/events/${eventId}`;
  const dayOptions = days?.length ? days : action ? [] : DEMO_DAYS;
  const error = localError ?? state.error;
  const activityError = error && /activity/i.test(error) ? error : undefined;
  const formError = error && !activityError ? error : undefined;

  function submit(e: React.FormEvent<HTMLFormElement>) {
    const data = new FormData(e.currentTarget);
    if (!String(data.get("activity") ?? "").trim()) {
      e.preventDefault();
      setLocalError("Add an activity name, for example Doors open.");
      return;
    }
    setLocalError(undefined);
    if (action) return; // let the form post to the server action
    e.preventDefault();
    setSaving(true);
    router.push(back);
  }

  return (
    <form action={formAction} onSubmit={submit} noValidate className="max-w-2xl border-[1.5px] border-ink bg-white p-4 md:p-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Day" htmlFor="line-day">
          {dayOptions.length > 0 ? (
            <Select id="line-day" name="day" defaultValue={dayOptions[0]!.value}>
              {dayOptions.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </Select>
          ) : (
            <Input id="line-day" name="day" type="date" required />
          )}
        </Field>
        <Field label="Call time" htmlFor="line-time" hint="24-hour, e.g. 13:00">
          <Input id="line-time" name="time" type="time" defaultValue="13:00" required />
        </Field>
        <Field label="Activity" htmlFor="line-activity" error={activityError} className="sm:col-span-2">
          <Input
            id="line-activity"
            name="activity"
            placeholder="Doors open"
            aria-invalid={activityError ? true : undefined}
          />
        </Field>
        <Field label="Vendor slot" htmlFor="line-slot" className="sm:col-span-2">
          <Select id="line-slot" name="slot" defaultValue="Catering">
            {vendorSlots.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </Field>
        <Field label="Notes for vendors (optional)" htmlFor="line-notes" className="sm:col-span-2">
          <Textarea id="line-notes" name="notes" placeholder="Power, access times, crew size" />
        </Field>
      </div>
      {formError && (
        <p role="alert" className="mt-5 text-sm font-bold text-error">
          {formError}
        </p>
      )}
      <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        <ButtonLink href={back} variant="secondary" className="sm:w-32">
          Cancel
        </ButtonLink>
        <Button type="submit" loading={saving || pending} className="sm:w-52">
          Add line
        </Button>
      </div>
    </form>
  );
}
