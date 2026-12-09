"use client";

import { useActionState } from "react";
import type { HostActionState } from "@/app/actions/host";
import { cn } from "@/lib/cn";

/**
 * One-button form that calls a server action and shows its error (or info) inline.
 * Styled by the caller (`className` from `buttonClass(...)`), so it matches the link it replaces.
 */
export function ActionButton({
  action,
  children,
  className,
  pendingLabel = "Working…",
  messageClassName,
  showInfo = false,
  "aria-label": ariaLabel,
}: {
  action: (prev: HostActionState, form: FormData) => Promise<HostActionState>;
  children: React.ReactNode;
  className?: string;
  pendingLabel?: string;
  messageClassName?: string;
  showInfo?: boolean;
  "aria-label"?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const message = state.error ?? (showInfo ? state.info : undefined);
  return (
    <form action={formAction} className="contents">
      <button type="submit" className={className} disabled={pending} aria-busy={pending || undefined} aria-label={ariaLabel}>
        {pending ? pendingLabel : children}
      </button>
      <p role={state.error ? "alert" : "status"} className={cn("text-sm font-bold empty:hidden", state.error && "text-error", messageClassName)}>
        {message ?? ""}
      </p>
    </form>
  );
}
