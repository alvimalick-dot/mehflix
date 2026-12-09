"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/cn";

const STEPS = ["Requested", "Accepted", "Paid", "Completed"] as const;

/** Timeline + "Mark completed" action, sharing completion state. */
export function BookingProgress({
  reached,
  bookingId,
  whatsapp,
}: {
  /** Index of the last reached step (0–3). */
  reached: number;
  bookingId: string;
  whatsapp: string;
}) {
  const [done, setDone] = useState(reached >= 3);
  const last = done ? 3 : reached;
  return (
    <>
      <div className="flex flex-wrap gap-3 sm:absolute sm:right-0 sm:top-13">
        <Button
          onClick={() => setDone(true)}
          disabled={done || reached < 2}
          className="w-full sm:w-52"
          aria-describedby={reached < 2 ? `${bookingId}-why` : undefined}
        >
          {done ? "Completed" : "Mark completed"}
        </Button>
        <a
          href={`https://wa.me/${whatsapp.replace(/\D/g, "")}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 w-full items-center justify-center rounded-ctl border-[1.5px] border-ink bg-white px-6 text-sm font-bold hover:bg-paper sm:hidden"
        >
          Chat on WhatsApp
        </a>
        {reached < 2 && (
          <p id={`${bookingId}-why`} className="w-full text-sm text-muted sm:w-52">
            Available once the advance is paid.
          </p>
        )}
      </div>

      <section className="mt-8 border border-line bg-white p-4 md:p-5" aria-labelledby="timeline-title">
        <h2 id="timeline-title" className="font-display text-xl md:text-[1.6rem]">
          Booking timeline
        </h2>
        <ol className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-lg font-bold md:gap-x-8">
          {STEPS.map((s, i) => (
            <li key={s} className="flex items-center gap-4 md:gap-8">
              <span className={cn("flex items-center gap-2", i > last && "text-muted")}>
                {i <= last ? (
                  <span aria-hidden>✓</span>
                ) : (
                  <span aria-hidden className="inline-block h-3.5 w-3.5 rounded-full border-[1.5px] border-ink" />
                )}
                {s}
                <span className="sr-only">{i <= last ? " (done)" : " (to do)"}</span>
              </span>
              {i < STEPS.length - 1 && <span aria-hidden>→</span>}
            </li>
          ))}
        </ol>
        <p role="status" className="mt-3 text-sm text-muted">
          {done ? "Marked completed. The client can now leave a review." : last === 2 ? "Awaiting completion" : null}
        </p>
      </section>
    </>
  );
}
