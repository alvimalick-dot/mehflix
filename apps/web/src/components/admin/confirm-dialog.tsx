"use client";

import { useEffect, useId, useRef } from "react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/cn";
import { dangerButton, outlineButton } from "./fields";

/** Modal confirmation built on <dialog> (native focus trap + Escape to close). */
export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  tone = "primary",
  onConfirm,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  body?: React.ReactNode;
  confirmLabel: string;
  tone?: "primary" | "danger";
  onConfirm: () => void;
  onClose: () => void;
  children?: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-163 border border-line bg-white p-0 text-ink backdrop:bg-ink/45"
    >
      <div className="p-5 md:p-6">
        <h2 id={titleId} className="font-display text-[1.6rem]">
          {title}
        </h2>
        {body && <p className="mt-5 text-muted">{body}</p>}
        {children && <div className="mt-6">{children}</div>}
        <div className="mt-10 flex flex-wrap justify-end gap-3">
          <button type="button" onClick={onClose} className={cn(outlineButton, "min-w-35")}>
            Cancel
          </button>
          {tone === "danger" ? (
            <button type="button" onClick={onConfirm} className={cn(dangerButton, "min-w-45")}>
              {confirmLabel}
            </button>
          ) : (
            <Button onClick={onConfirm} className="min-w-45 text-base">
              {confirmLabel}
            </Button>
          )}
        </div>
      </div>
    </dialog>
  );
}
