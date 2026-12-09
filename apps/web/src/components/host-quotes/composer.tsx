"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import type { HostActionState } from "@/app/actions/host";
import { Button } from "@/components/ui";

/** Reply box. Sends through the messaging API; the thread re-renders from the server. */
export function Composer({
  to,
  action,
}: {
  to: string;
  action: (prev: HostActionState, form: FormData) => Promise<HostActionState>;
}) {
  const [text, setText] = useState("");
  const [state, formAction, pending] = useActionState(action, {});
  const lastState = useRef(state);

  // Clear the box once the API accepted the message.
  useEffect(() => {
    if (state !== lastState.current && state.info === "sent") setText("");
    lastState.current = state;
  }, [state]);

  return (
    <>
      <form
        className="mt-4 flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-end"
        action={formAction}
        onSubmit={(e) => {
          if (!text.trim()) e.preventDefault();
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
