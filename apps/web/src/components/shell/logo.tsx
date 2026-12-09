import Link from "next/link";
import { cn } from "@/lib/cn";

/** The Mehflix mark: an M with a spotlight star. Same artwork as public/brand/mehflix-mark.svg. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 64 64" className={cn("h-8 w-8 shrink-0", className)}>
      <rect width="64" height="64" rx="14" fill="#0e1b2c" />
      <path d="M16 47V19l16 17 16-17v28" fill="none" stroke="#ffffff" strokeWidth="7" strokeLinejoin="round" strokeLinecap="round" />
      <path
        transform="translate(24.8 4.6) scale(.6)"
        fill="#e5352b"
        d="M12 0c.6 6.4 5.6 11.4 12 12-6.4.6-11.4 5.6-12 12-.6-6.4-5.6-11.4-12-12C6.4 11.4 11.4 6.4 12 0Z"
      />
    </svg>
  );
}

export function Logo({ className, inverted }: { className?: string; inverted?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="MEHFLIX home"
      className={cn("inline-flex items-center gap-2 font-display text-[1.6rem] font-extrabold leading-none", inverted ? "text-white" : "text-ink", className)}
    >
      <LogoMark />
      MEHFLIX
    </Link>
  );
}
