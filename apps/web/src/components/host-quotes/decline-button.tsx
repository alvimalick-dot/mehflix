"use client";

import { useState } from "react";
import { Button } from "@/components/ui";

/** Decline with one-step undo; the result is announced politely. */
export function DeclineButton({ vendor }: { vendor: string }) {
  const [declined, setDeclined] = useState(false);
  return (
    <>
      {declined ? (
        <Button variant="secondary" className="px-3" onClick={() => setDeclined(false)} aria-label={`Undo decline for ${vendor}`}>
          Undo decline
        </Button>
      ) : (
        <Button variant="secondary" className="px-3" onClick={() => setDeclined(true)} aria-label={`Decline ${vendor}`}>
          Decline
        </Button>
      )}
      <p role="status" className="col-span-2 text-sm font-bold empty:hidden">
        {declined ? `× Declined. ${vendor} will be told you chose another quote.` : ""}
      </p>
    </>
  );
}
