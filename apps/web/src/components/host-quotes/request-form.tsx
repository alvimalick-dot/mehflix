"use client";

import { useRouter } from "next/navigation";
import { startTransition, useActionState, useState } from "react";
import { requestQuotes } from "@/app/actions/host";
import { Button } from "@/components/ui";
import { cn } from "@/lib/cn";
import { StickyActions } from "./bits";

export type VendorOption = { slug: string; name: string; tierLabel: string; category: string };
export type SessionNeed = { id: string; activity: string; when: string; whenShort: string; text: string };

const boxCls =
  "border border-line bg-white px-3.5 py-3 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-gel";

export function RequestForm({
  vendors,
  initialSelected,
  sessions,
  city,
  live = false,
  eventName = "",
}: {
  vendors: VendorOption[];
  initialSelected: string[];
  sessions: SessionNeed[];
  city: string;
  /** API mode: `slug` is the vendor id, session `id` is the event session id; submit posts quote requests. */
  live?: boolean;
  eventName?: string;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>(initialSelected);
  const [needs, setNeeds] = useState(() => Object.fromEntries(sessions.map((s) => [s.id, s.text])));
  const [files, setFiles] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sendingDemo, setSending] = useState(false);
  const [state, sendRequest, sendingLive] = useActionState(requestQuotes, {});
  const [idempotencyKey] = useState(() => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now())));
  const sending = sendingDemo || sendingLive;
  const shownError = error ?? state.error ?? null;

  const filled = sessions.filter((s) => needs[s.id]?.trim()).length;

  function toggle(slug: string) {
    setError(null);
    setSelected((cur) => (cur.includes(slug) ? cur.filter((s) => s !== slug) : [...cur, slug]));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (selected.length === 0) {
      setError("Choose at least one vendor.");
      document.getElementById("vendor-" + vendors[0]?.slug)?.focus();
      return;
    }
    if (filled === 0) {
      setError("Add what you need for at least one session.");
      return;
    }
    if (live) {
      const fd = new FormData();
      for (const id of selected) fd.append("vendorIds", id);
      fd.set("eventName", eventName);
      fd.set("idempotencyKey", idempotencyKey);
      fd.set("needs", JSON.stringify(sessions.map((s) => ({ sessionId: s.id, activity: s.activity, text: needs[s.id] ?? "" }))));
      startTransition(() => sendRequest(fd));
      return;
    }
    setSending(true);
    router.push(`/host/quotes/request/sent?n=${selected.length}&s=${filled}`);
  }

  const summary = (
    <p className="mt-2 text-sm text-muted tnum">
      {selected.length} {selected.length === 1 ? "vendor" : "vendors"} · {filled} {filled === 1 ? "session" : "sessions"} · {city}
    </p>
  );

  return (
    <form onSubmit={submit} noValidate className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_368px]">
      <div className="flex flex-col gap-5 md:border md:border-line md:bg-white md:p-5">
        <fieldset className={cn(boxCls, shownError && selected.length === 0 && "border-error")} aria-describedby={shownError ? "request-error" : undefined}>
          <legend className="float-left w-full text-xs font-bold text-muted">Vendors</legend>
          <ul className="clear-both mt-1 flex flex-col gap-2 md:flex-row md:flex-wrap md:gap-x-6">
            {vendors.map((v) => {
              const on = selected.includes(v.slug);
              return (
                <li key={v.slug}>
                  <label className="flex min-h-11 cursor-pointer items-start gap-2 py-1.5 md:items-center">
                    <input
                      id={"vendor-" + v.slug}
                      type="checkbox"
                      checked={on}
                      onChange={() => toggle(v.slug)}
                      className="peer sr-only"
                    />
                    <span aria-hidden className="w-4 shrink-0 text-center font-bold peer-focus-visible:outline-2 peer-focus-visible:outline-gel">
                      {on ? "✓" : "○"}
                    </span>
                    <span>
                      <span className={cn("block", on ? "font-bold text-ink" : "text-muted")}>{v.name}</span>
                      <span className="block text-xs text-muted md:hidden">
                        {v.tierLabel} · {v.category}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>

        {sessions.map((s) => (
          <div key={s.id} className={boxCls}>
            <label htmlFor={"need-" + s.id} className="block text-xs font-bold text-muted tnum">
              {s.activity} <span aria-hidden>/</span> <span className="hidden md:inline">{s.when}</span>
              <span className="md:hidden">{s.whenShort}</span>
            </label>
            <textarea
              id={"need-" + s.id}
              rows={2}
              value={needs[s.id]}
              onChange={(e) => setNeeds((n) => ({ ...n, [s.id]: e.target.value }))}
              placeholder="What should the vendor bring or do?"
              className="mt-1 w-full resize-y bg-transparent text-ink outline-none placeholder:text-muted tnum"
            />
          </div>
        ))}

        <div className={boxCls}>
          <span className="block text-xs font-bold text-muted">Attachments</span>
          <label className="mt-1 flex min-h-11 cursor-pointer items-center gap-2">
            <input
              type="file"
              multiple
              className="peer sr-only"
              onChange={(e) => setFiles(Array.from(e.target.files ?? []).map((f) => f.name))}
            />
            <span aria-hidden className="text-lg leading-none">
              +
            </span>
            <span className="peer-focus-visible:underline">Upload brief, run-of-show or photos</span>
          </label>
          {files.length > 0 && (
            <ul className="mt-1 text-sm text-muted">
              {files.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          )}
        </div>

        {shownError && (
          <p id="request-error" role="alert" className="text-sm font-bold text-error">
            {shownError}
          </p>
        )}

        <StickyActions className="md:mt-16 md:justify-end">
          <Button type="submit" loading={sending} className="md:min-w-58">
            <span className="hidden md:inline">Send quote request</span>
            <span className="md:hidden">Send request</span>
          </Button>
        </StickyActions>
      </div>

      <aside aria-labelledby="request-summary" className="order-first border border-line bg-white p-4 lg:order-none lg:min-h-32">
        <h2 id="request-summary" className="font-bold">
          Request summary
        </h2>
        {summary}
      </aside>
    </form>
  );
}

