import Link from "next/link";
import { buttonClass, Display } from "@/components/ui";
import { cn } from "@/lib/cn";
import { callSheetRows } from "@/lib/mock-showday";
import { cueStatusLabel, type CallSheet, type CallSheetRevision, type Cue, type CueStatus, type NowNext } from "@/lib/types/showday";

/* ------------------------------------------------------------------ */
/* Page header for show-day screens: back link, large title, subtitle  */
/* ------------------------------------------------------------------ */

export function BackLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <Link
      href={href}
      className={cn("no-print inline-flex min-h-11 items-center gap-2 text-sm font-bold text-gel hover:underline md:text-base", className)}
    >
      <span aria-hidden className="rtl:rotate-180">
        ‹
      </span>
      {children}
    </Link>
  );
}

export function ShowHeader({
  back,
  eyebrow,
  title,
  subtitle,
}: {
  back?: { href: string; label: React.ReactNode };
  eyebrow?: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
}) {
  return (
    <header className="mb-6 md:mb-8">
      {back && (
        <div className="-mt-2 mb-2 border-b-[1.5px] border-ink pb-1 md:mb-3 md:border-0 md:pb-0">
          <BackLink href={back.href}>{back.label}</BackLink>
        </div>
      )}
      {eyebrow && <p className="mb-2 text-xs font-bold md:text-sm">{eyebrow}</p>}
      <Display className="text-[2.5rem] md:text-[4rem]">{title}</Display>
      {subtitle && <p className="mt-2 text-sm text-muted tnum md:mt-4 md:text-xl">{subtitle}</p>}
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* Cue status pill — always a text label                               */
/* ------------------------------------------------------------------ */

const cueTone: Record<CueStatus, string> = {
  "in-progress": "bg-rev-blue",
  "on-site": "bg-rev-blue",
  next: "bg-paper",
  complete: "bg-paper",
  "at-risk": "bg-rev-yellow",
  delayed: "bg-rev-pink",
};

export function CuePill({ status, label, className }: { status: CueStatus; label?: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex min-h-7 min-w-26 items-center justify-center rounded-full px-3.5 text-sm font-bold whitespace-nowrap",
        cueTone[status],
        className,
      )}
    >
      {label ?? cueStatusLabel[status]}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Now / next band                                                     */
/* ------------------------------------------------------------------ */

function NowNextCell({ item, className, urdu }: { item: NowNext | { label: string; time: string; title: string; note?: string }; className?: string; urdu?: boolean }) {
  return (
    <div className={cn("flex min-w-0 flex-col px-3 py-2.5 md:px-3.5", className)}>
      <p className="text-xs font-bold text-white/90 tnum md:text-sm">
        {item.label} · {item.time}
      </p>
      <p className={cn("mt-0.5 text-white", urdu ? "text-2xl font-bold leading-[2]" : "font-display text-[1.6rem] md:text-[1.75rem]")}>
        {item.title}
      </p>
      {item.note && <p className="mt-1 text-xs text-white md:text-sm">{item.note}</p>}
    </div>
  );
}

export function NowNextBand({
  now,
  next,
  urdu,
  className,
}: {
  now: NowNext | { label: string; time: string; title: string; note?: string };
  next: NowNext | { label: string; time: string; title: string; note?: string };
  urdu?: boolean;
  className?: string;
}) {
  return (
    <section aria-label={urdu ? "ابھی اور اگلا" : "Now and next"} className={cn("grid grid-cols-2 bg-ink py-2 md:py-3", className)}>
      <NowNextCell item={now} urdu={urdu} />
      <NowNextCell item={next} urdu={urdu} className="border-s border-white/80" />
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Today's cues                                                        */
/* ------------------------------------------------------------------ */

export function CueTable({
  cues,
  caption = "Today’s cues",
  labels,
  timeHeader = "Call time",
  cueHeader = "Cue",
  statusHeader = "Status",
}: {
  cues: (Cue & { label?: string })[];
  caption?: string;
  labels?: Partial<Record<CueStatus, string>>;
  timeHeader?: string;
  cueHeader?: string;
  statusHeader?: string;
}) {
  return (
    <table className="w-full border-collapse text-start">
      <caption className="sr-only">{caption}</caption>
      <thead className="sr-only">
        <tr>
          <th scope="col">{timeHeader}</th>
          <th scope="col">{cueHeader}</th>
          <th scope="col">{statusHeader}</th>
        </tr>
      </thead>
      <tbody>
        {cues.map((c) => (
          <tr key={c.activity} className={cn("border-b-[1.5px] border-ink", c.changed && "animate-line-flash")}>
            <th
              scope="row"
              className="w-19 border-e-[1.5px] border-ink px-2.5 py-3 text-start align-middle font-bold tnum md:w-31 md:px-3"
            >
              {c.time}
            </th>
            <td className="bg-white/90 px-3 py-3 align-middle">
              <span className="block font-bold">{c.activity}</span>
              <span className="mt-1 block text-sm text-muted">{c.lead}</span>
            </td>
            <td className="bg-white/90 py-3 pe-3 text-end align-middle">
              <CuePill status={c.status} label={c.label ?? labels?.[c.status]} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ------------------------------------------------------------------ */
/* Risk note — yellow working paper                                    */
/* ------------------------------------------------------------------ */

export function RiskNote({
  title,
  body,
  owner,
  className,
}: {
  title: string;
  body: string;
  owner?: string;
  className?: string;
}) {
  return (
    <aside role="note" className={cn("border-[1.5px] border-ink bg-rev-yellow p-3 md:min-h-51 md:p-3", className)}>
      <p className="font-bold tnum">{title}</p>
      <p className="mt-1.5 tnum">{body}</p>
      {owner && <p className="mt-8 hidden font-bold md:block md:mt-14">{owner}</p>}
    </aside>
  );
}

/* ------------------------------------------------------------------ */
/* Action bar: sticky bottom bar on mobile, inline row on desktop       */
/* ------------------------------------------------------------------ */

export function ActionBar({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "no-print sticky bottom-0 z-10 -mx-4 mt-6 flex gap-2.5 border-t-[1.5px] border-ink bg-white px-4 py-4",
        "md:static md:mx-0 md:mt-16 md:gap-4 md:border-0 md:bg-transparent md:p-0",
        "[&>*]:flex-1 md:[&>*]:min-w-55 md:[&>*]:flex-none",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function ActionLink({
  href,
  variant = "primary",
  children,
}: {
  href: string;
  variant?: "primary" | "secondary";
  children: React.ReactNode;
}) {
  return (
    <Link href={href} className={buttonClass(variant, "md", "px-4 text-base md:px-8")}>
      {children}
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/* Vendor call sheet card                                              */
/* ------------------------------------------------------------------ */

export function CallSheetCard({
  sheet,
  revision,
  variant = "screen",
  highlight = false,
  className,
}: {
  sheet: CallSheet;
  revision: CallSheetRevision;
  /** Briefly highlight the lines this revision changed. */
  highlight?: boolean;
  /** screen: label column on ≥sm, stacked on mobile. print: always stacked, roomy rows, vendor-copy footer. */
  variant?: "screen" | "print";
  className?: string;
}) {
  const rows = callSheetRows(sheet, revision);
  const print = variant === "print";
  return (
    <article
      aria-label={`${sheet.event} vendor call sheet, revision ${revision.n}`}
      className={cn("border-[1.5px] border-ink bg-white [-webkit-print-color-adjust:exact] [print-color-adjust:exact]", className)}
    >
      <header className="bg-ink px-3.5 pb-4 pt-3 text-white">
        <Display as="h2" className="text-[1.6rem] text-white md:text-[1.75rem]">
          {sheet.event}
        </Display>
        <p className="mt-2 text-sm font-bold md:text-base">
          Vendor call sheet · Revision {revision.n}
          {print && " · 1 / 1"}
        </p>
      </header>
      <dl>
        {rows.map(([k, v], i) => (
          <div
            key={k}
            className={cn(
              "border-b border-line px-3 py-2 last:border-b-0",
              print ? "min-h-20.75 text-sm" : "text-sm sm:grid sm:min-h-13.25 sm:grid-cols-[156px_1fr] sm:items-start sm:py-3.5 sm:text-base",
              i === rows.length - 1 && !print && "sm:pb-12",
              highlight && revision.change && (k === "Call time" || k === "Revision updated") && "animate-line-flash",
            )}
          >
            <dt className="font-bold">{k}</dt>
            <dd className="tnum">{v}</dd>
          </div>
        ))}
      </dl>
      {print && (
        <p className="px-3 pb-12 pt-8 text-sm text-muted">Vendor copy · Contains only this vendor’s cue and contact details.</p>
      )}
    </article>
  );
}

/** Side note next to a call sheet: vendor-only preview, or acknowledgement needed. */
export function SheetNote({ tone, title, body }: { tone: "plain" | "blue"; title: string; body: string }) {
  return (
    <aside
      role="note"
      className={cn(
        "border-[1.5px] border-ink p-3 lg:min-h-67.5",
        tone === "blue" ? "bg-rev-blue" : "bg-white",
      )}
    >
      <p className="font-bold">{title}</p>
      <p className="mt-1.5 text-muted">{body}</p>
      <p className="mt-16 hidden text-muted lg:block">
        The revision number and last updated time stay visible on the shared and printed copy.
      </p>
    </aside>
  );
}

/** Coloured strip above the vendor's call sheet (acknowledgement requested / done). */
export function AckBanner({ tone, title, body }: { tone: "yellow" | "blue"; title: string; body: string }) {
  return (
    <div
      role="status"
      className={cn("border-[1.5px] border-ink px-3 py-2.5", tone === "yellow" ? "bg-rev-yellow" : "bg-rev-blue")}
    >
      <p className="font-bold">{title}</p>
      <p className="mt-0.5 text-sm tnum">{body}</p>
    </div>
  );
}

export function WhatsAppPreview({ lines }: { lines: string[] }) {
  return (
    <section aria-labelledby="wa-preview" className="max-w-193.5">
      <h2 id="wa-preview" className="bg-rev-blue px-3 py-3 font-bold">
        WhatsApp message preview
      </h2>
      <div className="flex min-h-71 flex-col gap-5 border-[1.5px] border-t-0 border-ink bg-white px-3 py-4 tnum md:min-h-80.5">
        {lines.map((l) => (
          <p key={l}>{l}</p>
        ))}
      </div>
    </section>
  );
}

/** Ink title bar used when the host previews the recipient's view. */
export function VendorViewBar() {
  return (
    <div className="mb-6 -mt-2 border-b-[1.5px] border-ink pb-2 md:mt-0 md:border-0 md:bg-ink md:px-6 md:py-4 md:pb-4">
      <p className="text-sm font-bold md:font-display md:text-[1.75rem] md:text-white">
        <span className="md:hidden">MEHFLIX · Vendor view</span>
        <span className="hidden md:inline">MEHFLIX / Vendor view</span>
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Prototype state links — every designed state is reachable           */
/* ------------------------------------------------------------------ */

export function StateLinks({
  label,
  items,
  active,
}: {
  label: string;
  items: { key: string; label: string; href: string }[];
  active: string;
}) {
  return (
    <nav aria-label={label} className="no-print mt-10 border-t border-line pt-4">
      <p className="text-xs font-bold text-muted">{label}</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {items.map((it, i) => (
          <li key={it.key}>
            <Link
              href={it.href}
              aria-current={it.key === active ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center gap-2 border px-3 text-xs font-bold tnum",
                it.key === active ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink",
              )}
            >
              <span aria-hidden>{String(i + 1).padStart(2, "0")}</span>
              {it.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
