"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import type { HostActionState } from "@/app/actions/host";
import { Button, buttonClass, Display } from "@/components/ui";
import { cn } from "@/lib/cn";
import { StickyActions } from "./bits";

const boxCls =
  "border border-line bg-white px-3.5 py-3 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-gel";

export function ReviewForm({
  bookingId,
  vendor,
  vendorSlug,
  completed = true,
  action,
}: {
  bookingId: string;
  vendor: string;
  vendorSlug: string;
  /** Whether the vendor has marked the booking complete (reviews need it). */
  completed?: boolean;
  /** API mode: POST /api/reviews. Without it the form is a local demo. */
  action?: (prev: HostActionState, form: FormData) => Promise<HostActionState>;
}) {
  const [rating, setRating] = useState(4);
  const [text, setText] = useState("Audio was clear and setup ran on time.");
  const [files, setFiles] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [doneLocal, setDone] = useState(false);
  const [state, publish, publishing] = useActionState(action ?? (async (s: HostActionState) => s), {});
  const done = doneLocal || state.info === "published";
  const shownError = error ?? state.error ?? null;

  if (done) {
    return (
      <div role="status" className="border-[1.5px] border-ink bg-rev-blue p-8 text-center md:p-12">
        <span aria-hidden className="font-display text-5xl">
          ✓
        </span>
        <Display as="h2" className="mt-4 text-[1.75rem]">
          Review published
        </Display>
        <p className="mt-2 text-muted">Thanks. Your review now shows on {vendor}&rsquo;s listing.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href={`/host/bookings/${bookingId}`} className={buttonClass("primary")}>
            Back to booking
          </Link>
          <Link href={`/vendors/${vendorSlug}`} className={buttonClass("secondary")}>
            View listing
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return setError("Write a sentence about how it went.");
        if (action) {
          const fd = new FormData();
          fd.set("rating", String(rating));
          fd.set("text", text.trim());
          startTransition(() => publish(fd));
          return;
        }
        setDone(true);
      }}
      className="flex flex-col gap-5 md:border md:border-line md:bg-white md:p-5"
    >
      <div className="hidden border border-line bg-white px-3.5 py-3 md:block">
        <div className="text-xs font-bold text-muted">Completion</div>
        <p className="mt-1">
          {completed ? (
            <>
              <span aria-hidden>✓ </span>Vendor completed the booking
            </>
          ) : (
            <>
              <span aria-hidden>○ </span>Waiting for the vendor to mark the booking complete
            </>
          )}
        </p>
      </div>

      <fieldset className={boxCls}>
        <legend className="float-left w-full text-xs font-bold text-muted">Rating</legend>
        <div className="clear-both flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center text-xl has-focus-visible:outline-2 has-focus-visible:outline-gel">
              <input
                type="radio"
                name="rating"
                value={n}
                checked={rating === n}
                onChange={() => setRating(n)}
                className="sr-only"
              />
              <span aria-hidden className={cn(n <= rating ? "text-ink" : "text-muted")}>
                {n <= rating ? "★" : "☆"}
              </span>
              <span className="sr-only">
                {n} {n === 1 ? "star" : "stars"}
              </span>
            </label>
          ))}
          <span className="ml-2 self-center text-sm text-muted tnum">{rating} of 5</span>
        </div>
      </fieldset>

      <div className={cn(boxCls, shownError && "border-error")}>
        <label htmlFor="review-text" className="block text-xs font-bold text-muted">
          Your review
        </label>
        <textarea
          id="review-text"
          rows={3}
          value={text}
          aria-invalid={!!shownError}
          aria-describedby={shownError ? "review-error" : undefined}
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
          }}
          className="mt-1 w-full resize-y bg-transparent outline-none"
        />
      </div>
      {shownError && (
        <p id="review-error" role="alert" className="-mt-3 text-sm text-error">
          {shownError}
        </p>
      )}

      <div className={boxCls}>
        <span className="block text-xs font-bold text-muted">Photos</span>
        <label className="mt-1 flex min-h-11 cursor-pointer items-center gap-2">
          <input
            type="file"
            accept="image/*"
            multiple
            className="peer sr-only"
            onChange={(e) => setFiles(Array.from(e.target.files ?? []).map((f) => f.name))}
          />
          <span aria-hidden className="text-lg leading-none">
            +
          </span>
          <span className="peer-focus-visible:underline">
            <span className="hidden md:inline">Upload event photos</span>
            <span className="md:hidden">Add photos</span>
          </span>
        </label>
        {files.length > 0 && (
          <ul className="text-sm text-muted">
            {files.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        )}
      </div>

      <StickyActions className="md:mt-36 md:justify-end">
        <Button type="submit" className="md:min-w-58" loading={publishing}>
          Publish review
        </Button>
      </StickyActions>
    </form>
  );
}
