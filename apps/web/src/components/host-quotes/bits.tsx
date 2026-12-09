import Link from "next/link";
import { cn } from "@/lib/cn";

/** Small screen label above each designed screen ("03 / Compare quotes"). Hidden on mobile and in print. */
export function ScreenLabel({ children }: { children: React.ReactNode }) {
  return <p className="no-print mb-3 hidden text-xs font-bold text-muted tnum md:block">{children}</p>;
}

/** Back link in gel blue, as in "‹ Compare quotes". */
export function BackLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <Link href={href} className={cn("mb-3 inline-flex min-h-11 items-center gap-2 font-bold text-gel hover:underline", className)}>
      <span aria-hidden>‹</span>
      {children}
    </Link>
  );
}

/**
 * Primary actions. On mobile they pin to the bottom of the viewport like the
 * 390 px boards; from `md` they sit inline in the page flow.
 */
export function StickyActions({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "sticky bottom-0 z-20 -mx-4 mt-8 flex gap-3 border-t-[1.5px] border-ink bg-white px-4 py-3 *:min-w-0 *:flex-1 max-md:*:whitespace-normal max-md:*:text-center max-md:*:leading-tight",
        "md:static md:mx-0 md:border-0 md:bg-transparent md:p-0 md:*:flex-none",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Light boxed row used across the forms: small label over body text. */
export function LabeledBox({
  label,
  children,
  className,
  as: Tag = "div",
}: {
  label: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  as?: "div" | "li" | "section";
}) {
  return (
    <Tag className={cn("border border-line bg-white px-3.5 py-3", className)}>
      <div className="text-xs font-bold text-muted tnum">{label}</div>
      <div className="mt-1">{children}</div>
    </Tag>
  );
}
