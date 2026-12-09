"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/cn";

export type ActionState = { ok?: boolean; error?: string; info?: string };

/**
 * A form posting to a server action, with a pending button and a status line.
 * Inputs are passed as children (they can be rendered on the server).
 */
export function ActionForm({
  action,
  hidden = {},
  submitLabel,
  pendingLabel = "Sending…",
  variant = "primary",
  size = "md",
  fullWidth,
  resetOnSuccess,
  className,
  children,
}: {
  action: (prev: ActionState, form: FormData) => Promise<ActionState>;
  hidden?: Record<string, string>;
  submitLabel: string;
  pendingLabel?: string;
  variant?: "primary" | "secondary" | "ink" | "ghost";
  size?: "sm" | "md" | "lg";
  fullWidth?: boolean;
  resetOnSuccess?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(action, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);

  return (
    <form ref={ref} action={formAction} className={cn("grid gap-3", className)}>
      {Object.entries(hidden).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      {children}
      <div className={cn("flex flex-wrap items-center gap-3", fullWidth && "block")}>
        <Button type="submit" variant={variant} size={size} loading={pending} loadingLabel={pendingLabel} className={cn(fullWidth && "w-full")}>
          {submitLabel}
        </Button>
        <p role="status" className={cn("text-sm", state.error ? "text-error" : "text-success", fullWidth && "mt-2")}>
          {state.error ?? state.info ?? ""}
        </p>
      </div>
    </form>
  );
}
