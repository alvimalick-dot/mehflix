"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import type { HostActionState } from "@/app/actions/host";
import { Button } from "@/components/ui";

/**
 * Reply box. With `action` (API conversations) it sends through the messaging API and the
 * thread re-renders from the server; without it (demo threads) sent messages are appended locally.
 */
export function Composer({
  to,
  action,
}: {
  to: string;
  action?: (prev: HostActionState, form: FormData) => Promise<HostActionState>;
}) {
  const [text, setText] = useState("");
  const [sent, setSent] = useState<string[]>([]);
  const [state, formAction, pending] = useActionState(action ?? (async (s: HostActionState) => s), {});
  const lastState = useRef(state);

  // Clear the box once the API accepted the message.
  useEffect(() => {
    if (state !== lastState.current && state.info === "sent") setText("");
    lastState.current = state;
  }, [state]);

  return (
    <>
      {sent.length > 0 && (
        <ol className="flex flex-col gap-3" aria-label="Sent just now">
          {sent.map((m, i) => (
            <li key={i} className="ml-auto max-w-[80%] border-[1.5px] border-ink bg-rev-blue px-3.5 py-2.5">
              <p>{m}</p>
              <p className="mt-1 text-xs text-muted">You · just now</p>
            </li>
          ))}
        </ol>
      )}
      <form
        className="mt-4 flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-end"
        action={formAction}
        onSubmit={(e) => {
          if (!text.trim()) {
            e.preventDefault();
            return;
          }
          if (action) return; // posts to the server action
          e.preventDefault();
          setSent((s) => [...s, text.trim()]);
          setText("");
        }}
      >
        <label className="flex-1">
          <span className="text-sm font-bold">Reply to {to}</span>
          <textarea
            name="body"
            rows={2}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="mt-1.5 w-full min-h-11 rounded-ctl border-[1.5px] border-ink bg-white px-3 py-2"
          />
        </label>
        <Button type="submit" disabled={!text.trim() || pending} loading={pending}>
          Send
        </Button>
      </form>
      {state.error && (
        <p role="alert" className="mt-2 text-sm font-bold text-error">
          {state.error}
        </p>
      )}
    </>
  );
}
