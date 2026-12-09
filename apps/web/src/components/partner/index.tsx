import { ButtonLink, Card, Display, TrustBand, type Tier } from "@/components/ui";
import { cn } from "@/lib/cn";

const tierNotes: Record<Tier, string> = {
  listed: "Your listing is visible. You can receive bookings after verification.",
  verified: "Your business documents have been reviewed by Mehflix.",
  trusted: "A strong track record and customer feedback have earned this tier.",
};

/** Small rev-blue chip used above titles on mobile ("Step 1 of 3", "Action required"). */
export function Chip({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex min-h-7 items-center bg-rev-blue px-3 text-xs font-bold text-ink tnum", className)}>
      {children}
    </span>
  );
}
/** Marketplace trust tiers: wristband + plain-language meaning. */
export function TrustTiers({ current }: { current?: Tier }) {
  const tiers: Tier[] = ["listed", "verified", "trusted"];
  return (
    <ul className="flex flex-col gap-5">
      {tiers.map((t) => (
        <li key={t} className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <TrustBand tier={t} className="w-52 max-w-[55%] shrink-0" />
          <span className="min-w-0 flex-1">
            {tierNotes[t]}
            {current === t && <span className="block text-sm font-bold">Your current tier</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Ink panel for status / action-required messages. */
export function InkPanel({
  title,
  heading,
  body,
  action,
  className,
}: {
  title: string;
  heading: string;
  body: string;
  action?: { label: string; href: string; primary: boolean };
  className?: string;
}) {
  return (
    <section className={cn("flex flex-col bg-ink p-4 text-white md:p-5", className)} aria-label={title}>
      <Display as="h2" className="text-xl text-white md:text-[1.6rem]">
        {title}
      </Display>
      <Display as="p" className="mt-8 text-[1.6rem] text-white md:text-[1.75rem]">
        {heading}
      </Display>
      <p className="mt-6 text-white/90">{body}</p>
      {action && (
        <ButtonLink
          href={action.href}
          variant={action.primary ? "primary" : "secondary"}
          className="mt-10 w-full self-start sm:w-56 md:mt-20"
        >
          {action.label}
        </ButtonLink>
      )}
    </section>
  );
}

/** Two-column panel grid used across partner screens. */
export function PanelGrid({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("grid items-start gap-5", className)}>{children}</div>;
}

/* ------------------------------------------------------------------ */
/* Boxed form fields — small label inside a light box, as in the boards */
/* ------------------------------------------------------------------ */

const boxShell =
  "block border border-line bg-white px-3 pb-2 pt-2.5 focus-within:border-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-gel";
const boxControl = "mt-0.5 block min-h-7 w-full bg-transparent text-[15px] text-ink tnum outline-none placeholder:text-muted";

export function BoxInput({
  label,
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className={cn(boxShell, className)}>
      <span className="block text-xs font-bold text-muted">{label}</span>
      <input className={boxControl} {...props} />
    </label>
  );
}

export function BoxTextarea({
  label,
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  return (
    <label className={cn(boxShell, className)}>
      <span className="block text-xs font-bold text-muted">{label}</span>
      <textarea className={cn(boxControl, "min-h-14 resize-y")} rows={2} {...props} />
    </label>
  );
}

export function BoxSelect({
  label,
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  return (
    <label className={cn(boxShell, "relative", className)}>
      <span className="block text-xs font-bold text-muted">{label}</span>
      <select className={cn(boxControl, "appearance-none pr-6")} {...props}>
        {children}
      </select>
      <span aria-hidden className="pointer-events-none absolute bottom-3 right-3 text-xs">
        ⌄
      </span>
    </label>
  );
}
