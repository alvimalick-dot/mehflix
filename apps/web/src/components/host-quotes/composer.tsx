"use client";

import { useState } from "react";
import { Button } from "@/components/ui";

/** Reply box: appends sent messages locally until the messaging API exists. */
export function Composer({ to }: { to: string }) {
  const [text, setText] = useState("");
  const [sent, setSent] = useState<string[]>([]);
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
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          setSent((s) => [...s, text.trim()]);
          setText("");
        }}
      >
        <label className="flex-1">
          <span className="text-sm font-bold">Reply to {to}</span>
          <textarea
            rows={2}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="mt-1.5 w-full min-h-11 rounded-ctl border-[1.5px] border-ink bg-white px-3 py-2"
          />
        </label>
        <Button type="submit" disabled={!text.trim()}>
          Send
        </Button>
      </form>
    </>
  );
}
