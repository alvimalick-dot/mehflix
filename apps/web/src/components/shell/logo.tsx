import Link from "next/link";
import { cn } from "@/lib/cn";

export function Logo({ className, inverted }: { className?: string; inverted?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="MEHFLIX home"
      className={cn("inline-flex items-center gap-1 font-display text-[1.6rem] leading-none", inverted ? "text-white" : "text-ink", className)}
    >
      MEHFLIX
      <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
        <path d="M12 0c.6 6.4 5.6 11.4 12 12-6.4.6-11.4 5.6-12 12-.6-6.4-5.6-11.4-12-12C6.4 11.4 11.4 6.4 12 0Z" />
      </svg>
    </Link>
  );
}
