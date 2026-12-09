"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui";
import { changeBookingStatus, type PartnerState } from "@/app/actions/partner";
import { cn } from "@/lib/cn";
import type { BookingStatus } from "@/lib/types/partner";

const STEPS = ["Requested", "Accepted", "Paid", "Completed"] as const;

const REACHED: Record<BookingStatus, number> = { requested: 0, accepted: 1, paid: 2, completed: 3, cancelled: 0, rejected: 0, expired: 0 };
const CLOSED: Partial<Record<BookingStatus, string>> = {
  cancelled: "This booking was cancelled.",
  rejected: "You declined this booking.",
  expired: "This booking request expired.",
};

/**
 * Timeline + vendor actions (accept / decline a request, mark completed).
 * Live: each action is a booking transition through the API. Demo: completion is local only.
 */
export function BookingProgress({
  status,
  bookingId,
  whatsapp,
  live,
}: {
  status: BookingStatus;
  bookingId: string;
  whatsapp?: string;
  live: boolean;
}) {
  const [demoDone, setDemoDone] = useState(false);
  const [state, action, pending] = useActionState(changeBookingStatus, {} as PartnerState);
  const reached = REACHED[status];
  const done = status === "completed" || (!live && demoDone);
  const last = done ? 3 : reached;
  const closed = CLOSED[status];
  const canComplete = status === "paid";

  return (
    <>
      <form action={live ? action : undefined} className="flex flex-wrap gap-3 sm:absolute sm:right-0 sm:top-13">
        <input type="hidden" name="bookingId" value={bookingId} />
        {status === "requested" && live ? (
          <>
            <Button type="submit" name="status" value="accepted" className="w-full sm:w-52" loading={pending} loadingLabel="Saving…">
              Accept booking
            </Button>
            <Button type="submit" name="status" value="rejected" variant="secondary" className="w-full sm:w-40" disabled={pending}>
              Decline
            </Button>
          </>
        ) : (
          <Button
            type={live ? "submit" : "button"}
            name="status"
            value="completed"
            onClick={live ? undefined : () => setDemoDone(true)}
            disabled={done || !canComplete || Boolean(closed)}
            loading={pending}
            loadingLabel="Saving…"
            className="w-full sm:w-52"
            aria-describedby={!done && !canComplete && !closed ? `${bookingId}-why` : undefined}
          >
            {done ? "Completed" : closed ? "Closed" : "Mark completed"}
          </Button>
        )}
        {whatsapp && (
          <a
            href={`https://wa.me/${whatsapp.replace(/\D/g, "")}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 w-full items-center justify-center rounded-ctl border-[1.5px] border-ink bg-white px-6 text-sm font-bold hover:bg-paper sm:hidden"
          >
            Chat on WhatsApp
          </a>
        )}
        {!done && !closed && !canComplete && status !== "requested" && (
          <p id={`${bookingId}-why`} className="w-full text-sm text-muted sm:w-52">
            Available once the advance is paid.
          </p>
        )}
        {status === "requested" && !live && (
          <p id={`${bookingId}-why`} className="w-full text-sm text-muted sm:w-52">
            Accept the request to continue.
          </p>
        )}
        {state.error && (
          <p role="alert" className="w-full text-sm font-bold text-error sm:w-52">
            {state.error}
          </p>
        )}
      </form>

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
          {state.info ??
            (closed
              ? closed
              : done
                ? "Marked completed. The client can now leave a review."
                : last === 2
                  ? "Awaiting completion"
                  : status === "requested"
                    ? "Awaiting your reply"
                    : null)}
        </p>
      </section>
    </>
  );
}
