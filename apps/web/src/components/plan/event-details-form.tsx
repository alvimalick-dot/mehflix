"use client";

import { startTransition, useActionState, useState } from "react";
import { saveEventDetails, type FormState } from "@/app/actions/plan";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";

type Session = { key: string; name: string; date: string; start: string; end: string };
type EventTypeOption = { code: string; name: string; defaultSessions: { name: string; start: string; end: string }[] };

/** Event basics for My plan: what, where, how many, which days. Saved into the guest plan cookie. */
export function EventDetailsForm({
  eventTypes,
  cities,
  initial,
  minDate,
}: {
  eventTypes: EventTypeOption[];
  cities: { slug: string; name: string }[];
  initial: {
    eventType?: string;
    citySlug?: string;
    guestCount?: number;
    budgetMax?: number;
    title?: string;
    notes?: string;
    sessions: Session[];
  };
  minDate: string;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveEventDetails, {});
  const [eventType, setEventType] = useState(initial.eventType ?? "");
  const [sessions, setSessions] = useState<Session[]>(
    initial.sessions.length ? initial.sessions : [{ key: "s1", name: "Main event", date: "", start: "18:00", end: "23:00" }],
  );

  const type = eventTypes.find((t) => t.code === eventType);
  const firstDate = sessions.find((s) => s.date)?.date ?? "";

  function fillUsualDays() {
    if (!type?.defaultSessions.length) return;
    const dayAfter = (i: number) => {
      if (!firstDate) return "";
      const d = new Date(`${firstDate}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() + i);
      return d.toISOString().slice(0, 10);
    };
    setSessions(type.defaultSessions.map((s, i) => ({ key: `s${i + 1}`, name: s.name, date: dayAfter(i), start: s.start, end: s.end })));
  }

  function update(i: number, patch: Partial<Session>) {
    setSessions((list) => list.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  }

  return (
    <form
      // Submitting through onSubmit (not the action prop) stops React resetting the form, which left the event type showing "Choose…".
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="grid gap-4"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Type of event" htmlFor="plan-type">
          <Select id="plan-type" name="eventType" value={eventType} onChange={(e) => setEventType(e.target.value)} required>
            <option value="">Choose…</option>
            {eventTypes.map((t) => (
              <option key={t.code} value={t.code}>
                {t.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="City" htmlFor="plan-city">
          <Select id="plan-city" name="city" defaultValue={initial.citySlug ?? ""} required>
            <option value="">Choose…</option>
            {cities.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Guests (about)" htmlFor="plan-guests">
          <Input id="plan-guests" name="guestCount" type="number" inputMode="numeric" min={1} max={100000} defaultValue={initial.guestCount ?? ""} required />
        </Field>
        <Field label="Budget, up to (PKR, optional)" htmlFor="plan-budget" hint="Helps our team pick the right options.">
          <Input id="plan-budget" name="budgetMax" inputMode="numeric" defaultValue={initial.budgetMax ? String(initial.budgetMax) : ""} placeholder="e.g. 1500000" />
        </Field>
      </div>

      <fieldset className="mt-2">
        <legend className="text-sm font-bold">Days and times</legend>
        <p className="mt-1 text-sm text-muted">
          One row per function, e.g. Mehndi, Baraat and Walima. Times are Pakistan time. An end time before the start means it runs past midnight.
        </p>
        <ul className="mt-3 grid gap-3">
          {sessions.map((s, i) => (
            <li key={i} className="grid gap-2 border border-line bg-paper p-3 sm:grid-cols-[1.3fr_1.2fr_0.8fr_0.8fr_auto] sm:items-end">
              <input type="hidden" name="sessionKey" value={s.key} />
              <Field label="Name" htmlFor={`sn-${i}`}>
                <Input id={`sn-${i}`} name="sessionName" value={s.name} onChange={(e) => update(i, { name: e.target.value })} maxLength={80} />
              </Field>
              <Field label="Date" htmlFor={`sd-${i}`}>
                <Input id={`sd-${i}`} name="sessionDate" type="date" min={minDate} value={s.date} onChange={(e) => update(i, { date: e.target.value })} />
              </Field>
              <Field label="Starts" htmlFor={`ss-${i}`}>
                <Input id={`ss-${i}`} name="sessionStart" type="time" value={s.start} onChange={(e) => update(i, { start: e.target.value })} />
              </Field>
              <Field label="Ends" htmlFor={`se-${i}`}>
                <Input id={`se-${i}`} name="sessionEnd" type="time" value={s.end} onChange={(e) => update(i, { end: e.target.value })} />
              </Field>
              <button
                type="button"
                className="min-h-11 px-2 text-sm font-bold hover:underline disabled:text-muted"
                disabled={sessions.length === 1}
                onClick={() => setSessions((list) => list.filter((_, j) => j !== i))}
                aria-label={`Remove ${s.name || `day ${i + 1}`}`}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-wrap gap-4">
          {sessions.length < 10 && (
            <button
              type="button"
              className="min-h-11 text-sm font-bold hover:underline"
              onClick={() => setSessions((l) => [...l, { key: `s${l.length + 1}${Date.now().toString(36).slice(-3)}`, name: "", date: firstDate, start: "18:00", end: "23:00" }])}
            >
              + Add another day
            </button>
          )}
          {type && type.defaultSessions.length > 1 && (
            <button type="button" className="min-h-11 text-sm font-bold hover:underline" onClick={fillUsualDays}>
              Use the usual {type.name.toLowerCase()} days ({type.defaultSessions.map((d) => d.name).join(", ")})
            </button>
          )}
        </div>
      </fieldset>

      <Field label="Name your event (optional)" htmlFor="plan-title">
        <Input id="plan-title" name="title" defaultValue={initial.title ?? ""} maxLength={160} placeholder="e.g. Ayesha & Hamza’s wedding" />
      </Field>
      <Field label="Anything our team should know? (optional)" htmlFor="plan-notes">
        <Textarea id="plan-notes" name="notes" defaultValue={initial.notes ?? ""} maxLength={600} placeholder="Theme, must-haves, dietary needs, parking…" />
      </Field>

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" variant="ink" loading={pending} loadingLabel="Saving…">
          Save event details
        </Button>
        <p role="status" className={state.error ? "text-sm text-error" : "text-sm text-success"}>
          {state.error ?? state.info ?? ""}
        </p>
      </div>
    </form>
  );
}
