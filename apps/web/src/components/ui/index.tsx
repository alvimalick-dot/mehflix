import Link from "next/link";
import { cn } from "@/lib/cn";

/* ------------------------------------------------------------------ */
/* Buttons — square-ish, strong labels. Black text on marquee red.     */
/* ------------------------------------------------------------------ */

type ButtonVariant = "primary" | "secondary" | "ink" | "ghost";
type ButtonSize = "sm" | "md" | "lg";

const buttonBase =
  "inline-flex items-center justify-center gap-2 rounded-ctl font-bold whitespace-nowrap transition-colors min-h-11 disabled:cursor-not-allowed disabled:bg-line disabled:text-muted disabled:border-line";

const buttonVariants: Record<ButtonVariant, string> = {
  primary: "bg-marquee text-on-marquee hover:bg-[#d42c22]",
  secondary: "bg-white text-ink border-[1.5px] border-ink hover:bg-paper",
  ink: "bg-ink text-white hover:bg-[#1b2c44]",
  ghost: "text-ink underline-offset-4 hover:underline",
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: "px-4 text-sm",
  md: "px-6 text-sm",
  lg: "px-8 text-base min-h-12",
};

export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string) {
  return cn(buttonBase, buttonVariants[variant], buttonSizes[size], className);
}

export function Button({
  variant = "primary",
  size = "md",
  loading,
  loadingLabel = "Sending…",
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  loadingLabel?: string;
}) {
  return (
    <button
      className={buttonClass(variant, size, className)}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? loadingLabel : children}
    </button>
  );
}

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
}: {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)}>
      {children}
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

export function Field({
  label,
  error,
  hint,
  htmlFor,
  className,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  htmlFor?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-sm font-bold text-ink">
        {label}
      </label>
      {children}
      {error ? (
        <p id={htmlFor ? `${htmlFor}-message` : undefined} className="text-sm text-error" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={htmlFor ? `${htmlFor}-message` : undefined} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export const inputClass =
  "w-full min-h-11 rounded-ctl border-[1.5px] border-ink bg-white px-3 text-base text-ink placeholder:text-muted tnum aria-[invalid=true]:border-error";

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(inputClass, className)} {...props} />;
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(inputClass, "min-h-28 py-2", className)} {...props} />;
}

export function Select({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(inputClass, "appearance-none bg-white pe-8", className)} {...props}>
      {children}
    </select>
  );
}

/** Props to spread on the control inside a <Field htmlFor={id}> so it is described by the error/hint. */
export function fieldAria(id: string, error?: string) {
  return { id, "aria-invalid": error ? true : undefined, "aria-describedby": `${id}-message` } as const;
}

/** Light "boxed" field used in filters and summaries: small label above a value. */
export function BoxField({
  label,
  value,
  className,
  children,
}: {
  label: string;
  value?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={cn("border border-line bg-white px-3 py-2.5", className)}>
      <div className="text-xs font-bold text-muted">{label}</div>
      <div className="mt-0.5 text-[15px] text-ink tnum">{value ?? children}</div>
    </div>
  );
}

export function PhoneInput({
  defaultValue = "300 1234567",
  className,
  ...props
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">) {
  return (
    <div
      className={cn(
        "flex min-h-11 items-stretch rounded-ctl border-[1.5px] border-ink bg-white focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-gel has-aria-invalid:border-error",
        className,
      )}
    >
      <span className="flex items-center border-e-[1.5px] border-ink px-3 font-bold tnum">+92</span>
      <input
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        defaultValue={defaultValue}
        className="w-full bg-transparent px-3 tnum outline-none"
        {...props}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Status pill — status always carries a text label                    */
/* ------------------------------------------------------------------ */

export type RunStatus = "quotes" | "booked" | "waiting" | "add" | "draft" | "declined" | "expired" | "paid";

export function StatusPill({
  status,
  label,
  hideIcon,
  className,
}: {
  status: RunStatus;
  label?: string;
  /** The Urdu boards show pills without the leading glyph. */
  hideIcon?: boolean;
  className?: string;
}) {
  const styles: Record<RunStatus, { cls: string; icon: string; text: string }> = {
    quotes: { cls: "bg-rev-blue text-ink", icon: "↳", text: "Quotes in" },
    booked: { cls: "bg-paper text-ink", icon: "✓", text: "Booked" },
    waiting: { cls: "bg-rev-yellow text-ink", icon: "◷", text: "Waiting for quotes" },
    add: { cls: "bg-white text-gel border-[1.5px] border-ink", icon: "+", text: "Add a vendor" },
    draft: { cls: "bg-white text-muted border border-line", icon: "○", text: "Draft" },
    declined: { cls: "bg-rev-pink text-ink", icon: "×", text: "Declined" },
    expired: { cls: "bg-line text-muted", icon: "–", text: "Expired" },
    paid: { cls: "bg-ink text-white", icon: "✓", text: "Advance paid" },
  };
  const s = styles[status];
  return (
    <span
      className={cn(
        "inline-flex min-h-8 items-center gap-2 rounded-full px-3.5 text-sm font-bold whitespace-nowrap",
        s.cls,
        className,
      )}
    >
      {!hideIcon && (
        // ↳ is directional: mirror it in right-to-left layouts
        <span aria-hidden className={status === "quotes" ? "rtl:-scale-x-100" : undefined}>
          {s.icon}
        </span>
      )}
      {label ?? s.text}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Trust wristbands — read stripe + symbol together with the label     */
/* ------------------------------------------------------------------ */

export type Tier = "listed" | "verified" | "trusted";

export function TrustBand({
  tier,
  size = "md",
  label,
  className,
}: {
  tier: Tier;
  size?: "sm" | "md";
  label?: string;
  className?: string;
}) {
  const cfg = {
    listed: { stripe: "bg-white", body: "bg-white", icon: "", text: "Listed" },
    verified: { stripe: "bg-ink", body: "bg-rev-blue", icon: "✓", text: "Verified" },
    trusted: { stripe: "bg-marquee", body: "bg-rev-pink", icon: "★", text: "Trusted" },
  }[tier];
  return (
    <span
      className={cn(
        "inline-flex items-stretch border-[1.5px] border-ink",
        size === "sm" ? "h-8 w-37 text-xs" : "h-10 w-44 text-sm",
        className,
      )}
    >
      <span className={cn("w-4 shrink-0", cfg.stripe)} aria-hidden />
      <span className={cn("flex flex-1 items-center gap-2 px-3 font-bold", cfg.body)}>
        {cfg.icon && <span aria-hidden>{cfg.icon}</span>}
        {label ?? cfg.text}
      </span>
      <span className={cn("w-4 shrink-0 border-s-[1.5px] border-dashed border-ink/70", cfg.body)} aria-hidden />
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Headings                                                            */
/* ------------------------------------------------------------------ */

export function Display({
  as: Tag = "h1",
  className,
  children,
}: {
  as?: "h1" | "h2" | "h3" | "p";
  className?: string;
  children: React.ReactNode;
}) {
  return <Tag className={cn("font-display text-ink", className)}>{children}</Tag>;
}

export function Breadcrumb({ items, className }: { items: { label: string; href?: string }[]; className?: string }) {
  return (
    <nav aria-label="Breadcrumb" className={cn("text-xs font-bold text-ink", className)}>
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((it, i) => (
          <li key={i} className="flex items-center gap-1.5">
            {i > 0 && <span aria-hidden>/</span>}
            {it.href ? (
              <Link href={it.href} className="hover:underline">
                {it.label}
              </Link>
            ) : (
              <span aria-current={i === items.length - 1 ? "page" : undefined}>{it.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function PageHeader({
  crumbs,
  title,
  subtitle,
  actions,
  className,
}: {
  crumbs?: { label: string; href?: string }[];
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("mb-8", className)}>
      {crumbs && <Breadcrumb items={crumbs} className="mb-4" />}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Display className="text-[2.5rem] md:text-[3rem]">{title}</Display>
          {subtitle && <p className="mt-2 text-base text-muted tnum md:text-lg">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
      </div>
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* Surfaces                                                            */
/* ------------------------------------------------------------------ */

export function Card({
  title,
  action,
  className,
  bodyClassName,
  children,
}: {
  title?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  children?: React.ReactNode;
}) {
  return (
    <section className={cn("border border-line bg-white", className)}>
      {title && (
        <div className="flex items-center justify-between gap-4 px-4 pt-4 md:px-5 md:pt-5">
          <Display as="h2" className="text-xl md:text-[1.6rem]">
            {title}
          </Display>
          {action}
        </div>
      )}
      <div className={cn("p-4 md:p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

/** "Paper" with the 1.5 px ink rule. */
export function Paper({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("border-[1.5px] border-ink bg-white", className)}>{children}</div>;
}

export function StatCard({
  label,
  value,
  inverted,
  note,
}: {
  label: string;
  value: React.ReactNode;
  inverted?: boolean;
  note?: string;
}) {
  return (
    <div className={cn("flex min-h-28 flex-col border p-4", inverted ? "border-ink bg-ink text-white" : "border-line bg-white")}>
      <div className={cn("text-xs font-bold", inverted ? "text-white/80" : "text-muted")}>{label}</div>
      <div className="mt-3 font-display text-[2.25rem] tnum">{value}</div>
      {note && <div className={cn("mt-auto text-xs", inverted ? "text-white/70" : "text-muted")}>{note}</div>}
    </div>
  );
}

/** Segmented tab chips (Upcoming · 02 / Drafts · 01 …). Purely presentational; pass `active` index. */
export function Tabs({
  items,
  active = 0,
  className,
}: {
  items: { label: string; href?: string }[];
  active?: number;
  className?: string;
}) {
  return (
    <div role="tablist" className={cn("flex flex-wrap gap-3", className)}>
      {items.map((t, i) => {
        const cls = cn(
          "inline-flex min-h-11 min-w-36 items-center justify-center border px-5 text-sm font-bold tnum",
          i === active ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:border-ink",
        );
        return t.href ? (
          <Link key={i} href={t.href} role="tab" aria-selected={i === active} className={cls}>
            {t.label}
          </Link>
        ) : (
          <button key={i} type="button" role="tab" aria-selected={i === active} className={cls}>
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

/** Choice card with a radio dot, as in "How will you use MEHFLIX?" */
export function ChoiceCard({
  name,
  value,
  title,
  description,
  defaultChecked,
  eyebrow,
}: {
  name: string;
  value: string;
  title: string;
  description?: string;
  defaultChecked?: boolean;
  eyebrow?: string;
}) {
  return (
    <label className="group flex cursor-pointer flex-col gap-1 border border-line bg-white p-4 has-checked:border-[1.5px] has-checked:border-ink has-focus-visible:outline-2 has-focus-visible:outline-gel">
      <input type="radio" name={name} value={value} defaultChecked={defaultChecked} className="sr-only" />
      {eyebrow && <span className="text-xs font-bold text-muted">{eyebrow}</span>}
      <span className="flex items-center gap-2 font-bold">
        <span
          aria-hidden
          className="size-3.5 rounded-full border-[1.5px] border-ink group-has-checked:bg-ink"
        />
        {title}
      </span>
      {description && <span className="text-sm text-muted">{description}</span>}
    </label>
  );
}

/* ------------------------------------------------------------------ */
/* Data states — keep the structure, say what happened, give next step */
/* ------------------------------------------------------------------ */

export function SkeletonRows({ rows = 3, label = "Loading" }: { rows?: number; label?: string }) {
  return (
    <div role="status" aria-label={label} className="border-[1.5px] border-ink bg-white">
      <div className="border-b-[1.5px] border-ink px-4 py-3 text-sm font-bold">{label}</div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex gap-6 border-b border-line px-4 py-5 last:border-b-0">
          <span className="h-2.5 w-10 animate-skeleton bg-line" />
          <span className="h-2.5 w-28 animate-skeleton bg-line" />
          <span className="h-2.5 w-24 animate-skeleton bg-line" />
          <span className="ms-auto h-2.5 w-20 animate-skeleton bg-line" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  body,
  action,
  tone = "empty",
  className,
}: {
  title: string;
  body?: string;
  action?: React.ReactNode;
  tone?: "empty" | "error";
  className?: string;
}) {
  return (
    <div className={cn("border-[1.5px] border-ink bg-white p-5", className)} role={tone === "error" ? "alert" : undefined}>
      <span aria-hidden className={cn("mb-4 block h-0.75 w-6", tone === "error" ? "bg-marquee" : "bg-gel")} />
      <Display as="h3" className="text-[1.6rem]">
        {title}
      </Display>
      {body && <p className="mt-2 text-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** The loading / empty / error triplet shown under every data view in the designs. */
export function StateStrip({
  empty,
  error,
  emptyAction = "Back to overview",
}: {
  empty: string;
  error: string;
  emptyAction?: string;
}) {
  return (
    <div className="no-print mt-10 grid gap-4 md:grid-cols-3" aria-label="Data state previews">
      <div className="border border-line bg-white p-4">
        <div className="text-xs font-bold">Loading</div>
        <div className="mt-3 h-2.5 w-3/5 animate-skeleton bg-line" />
        <div className="mt-2 h-2.5 w-2/5 animate-skeleton bg-line" />
      </div>
      <div className="border border-line bg-white p-4">
        <div className="text-xs font-bold">Empty</div>
        <p className="mt-2 text-sm text-muted">{empty}</p>
        <button type="button" className="mt-2 text-xs font-bold hover:underline">
          {emptyAction}
        </button>
      </div>
      <div className="border border-line bg-white p-4">
        <div className="text-xs font-bold text-error">Error</div>
        <p className="mt-2 text-sm text-muted">{error}</p>
        <button type="button" className="mt-2 text-xs font-bold hover:underline">
          Retry <span aria-hidden>↻</span>
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Misc                                                                */
/* ------------------------------------------------------------------ */

export function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("tnum", className)} aria-label={`${value} out of 5 stars`}>
      <span aria-hidden>★</span> {value.toFixed(1)}
    </span>
  );
}

export function Dot() {
  return (
    <span aria-hidden className="px-1.5">
      ·
    </span>
  );
}

export function KeyValue({ items, className }: { items: [string, React.ReactNode][]; className?: string }) {
  return (
    <dl className={cn("divide-y divide-line", className)}>
      {items.map(([k, v]) => (
        <div key={k} className="flex items-baseline justify-between gap-4 py-2.5">
          <dt className="text-sm text-muted">{k}</dt>
          <dd className="text-end font-bold tnum">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
