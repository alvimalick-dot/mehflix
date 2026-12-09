"use client";

import { useRef, useState } from "react";
import { cn } from "@/lib/cn";

/** Six-digit verification code with auto-advance, backspace and paste support. */
export function OtpInput({
  length = 6,
  initial = "",
  name,
  label = "Enter the six-digit code",
  resendSeconds = 28,
  className,
}: {
  length?: number;
  initial?: string;
  /** Submit the joined digits under this form field name. */
  name?: string;
  label?: string;
  resendSeconds?: number;
  className?: string;
}) {
  const [digits, setDigits] = useState<string[]>(() =>
    Array.from({ length }, (_, i) => initial[i] ?? ""),
  );
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  const setAt = (i: number, v: string) =>
    setDigits((d) => {
      const n = [...d];
      n[i] = v;
      return n;
    });

  return (
    <fieldset className={className}>
      <legend className="mb-3 text-sm font-bold">{label}</legend>
      {name && <input type="hidden" name={name} value={digits.join("")} />}
      <div className="flex gap-2.5">
        {digits.map((d, i) => (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            aria-label={`Digit ${i + 1}`}
            inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            maxLength={1}
            value={d}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, "").slice(-1);
              setAt(i, v);
              if (v && i < length - 1) refs.current[i + 1]?.focus();
            }}
            onKeyDown={(e) => {
              if (e.key === "Backspace" && !digits[i] && i > 0) refs.current[i - 1]?.focus();
            }}
            onPaste={(e) => {
              const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, length);
              if (!text) return;
              e.preventDefault();
              setDigits(Array.from({ length }, (_, k) => text[k] ?? ""));
              refs.current[Math.min(text.length, length - 1)]?.focus();
            }}
            className={cn(
              "h-14 w-12 rounded-ctl border-[1.5px] border-ink bg-white text-center text-lg tnum md:w-14",
            )}
          />
        ))}
      </div>
      <p className="mt-3 text-sm font-bold text-muted tnum">Resend in 00:{String(resendSeconds).padStart(2, "0")}</p>
    </fieldset>
  );
}
