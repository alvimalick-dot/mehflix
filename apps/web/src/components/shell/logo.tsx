import Link from "next/link";
import { cn } from "@/lib/cn";

/** The Mehflix app mark: a script "m" over the red smile. Same artwork as public/brand/mehflix-mark.svg. */
export function LogoMark({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- static SVG, no resizing needed
    <img src="/brand/mehflix-mark.svg" alt="" aria-hidden className={cn("h-8 w-8 shrink-0", className)} />
  );
}

/** The primary logo: the "mehflix" script wordmark with the red swoosh. */
export function Logo({ className, inverted }: { className?: string; inverted?: boolean }) {
  return (
    <Link href="/" aria-label="Mehflix home" className={cn("inline-flex items-center leading-none", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- static SVG, no resizing needed */}
      <img
        src={inverted ? "/brand/mehflix-logo-white.svg" : "/brand/mehflix-logo.svg"}
        alt="Mehflix"
        width={120}
        height={47}
        className="h-10 w-auto"
      />
    </Link>
  );
}
