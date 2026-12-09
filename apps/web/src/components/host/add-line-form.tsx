"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ButtonLink, Field, Input, Select, Textarea } from "@/components/ui";
import { vendorSlots } from "@/lib/mock-host";

export function AddLineForm({ eventId }: { eventId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const back = `/host/events/${eventId}`;

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    if (!String(data.get("activity") ?? "").trim()) {
      setError("Add an activity name, for example Doors open.");
      return;
    }
    setError(undefined);
    setSaving(true);
    router.push(back);
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-2xl border-[1.5px] border-ink bg-white p-4 md:p-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Day" htmlFor="line-day">
          <Select id="line-day" name="day" defaultValue="18 February">
            <option>18 February</option>
            <option>19 February</option>
          </Select>
        </Field>
        <Field label="Call time" htmlFor="line-time" hint="24-hour, e.g. 13:00">
          <Input id="line-time" name="time" type="time" defaultValue="13:00" required />
        </Field>
        <Field label="Activity" htmlFor="line-activity" error={error} className="sm:col-span-2">
          <Input
            id="line-activity"
            name="activity"
            placeholder="Doors open"
            aria-invalid={error ? true : undefined}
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
      <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        <ButtonLink href={back} variant="secondary" className="sm:w-32">
          Cancel
        </ButtonLink>
        <Button type="submit" loading={saving} className="sm:w-52">
          Add line
        </Button>
      </div>
    </form>
  );
}
