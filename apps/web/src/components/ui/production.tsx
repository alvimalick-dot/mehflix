import { cn, pkr, pkrDelta } from "@/lib/cn";
import { Display, StatusPill, type RunStatus } from "./index";

/* ------------------------------------------------------------------ */
/* Run sheet — time, activity, vendor slot, status                     */
/* ------------------------------------------------------------------ */

export type RunLine = {
  time: string;
  activity: string;
  slot: string;
  status: RunStatus;
  statusLabel?: string;
  href?: string;
  changed?: boolean;
};

export function RunSheet({
  title,
  meta,
  lines,
  dark = false,
  headers = ["Call time", "Activity", "Vendor slot", "Status"],
  className,
}: {
  title?: string;
  meta?: string;
  lines: RunLine[];
  /** Landing hero variant uses an ink title bar. */
  dark?: boolean;
  /** Column labels, for translated sheets. */
  headers?: [string, string, string, string];
  className?: string;
}) {
  return (
    <div className={cn("border-[1.5px] border-ink bg-white", className)}>
      {title && (
        <div className={cn("px-4 py-4 md:px-5", dark ? "bg-ink text-white" : "border-b-0")}>
          <Display as="h2" className={cn("text-[1.75rem]", dark && "text-white")}>
            {title}
          </Display>
          {meta && <p className={cn("mt-1 tnum", dark ? "text-white/85" : "text-muted")}>{meta}</p>}
        </div>
      )}
      <table className="w-full border-collapse text-start">
        <thead>
          <tr className={cn("text-sm font-bold", dark ? "border-b-[1.5px] border-ink text-muted" : "bg-ink text-white")}>
            <th scope="col" className="px-4 py-2.5 font-bold md:px-5">
              {headers[0]}
            </th>
            <th scope="col" className="px-3 py-2.5 font-bold">
              {headers[1]}
            </th>
            <th scope="col" className="hidden px-3 py-2.5 font-bold sm:table-cell">
              {headers[2]}
            </th>
            <th scope="col" className="px-3 py-2.5 font-bold">
              {headers[3]}
            </th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={i} className={cn("border-b-[1.5px] border-ink last:border-b-0", l.changed && "animate-line-flash")}>
              <td className="px-4 py-3.5 font-bold tnum md:px-5">{l.time}</td>
              <td className="px-3 py-3.5 font-bold">
                {l.activity}
                <div className="font-normal text-muted sm:hidden">{l.slot}</div>
              </td>
              <td className="hidden px-3 py-3.5 sm:table-cell">{l.slot}</td>
              <td className="px-3 py-3">
                {l.href ? (
                  <a href={l.href} className="inline-block rounded-full">
                    <StatusPill status={l.status} label={l.statusLabel} className="w-full min-w-44 sm:w-48" />
                  </a>
                ) : (
                  <StatusPill status={l.status} label={l.statusLabel} className="w-full min-w-44 sm:w-48" />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Compact 390 px run-sheet line (mobile). */
export function RunLineCompact({ line, className }: { line: RunLine; className?: string }) {
  return (
    <div className={cn("flex gap-5 border-[1.5px] border-ink bg-white p-3.5", className)}>
      <div className="font-bold tnum">{line.time}</div>
      <div className="flex flex-col gap-1.5">
        <div className="font-bold">{line.activity}</div>
        <div>{line.slot}</div>
        <StatusPill status={line.status} label={line.statusLabel} className="self-start" />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Quote papers — revisions layered like working papers                */
/* ------------------------------------------------------------------ */

export type Revision = {
  n: number;
  price: number;
  /** Change against the previous revision; omit for the original. */
  delta?: number;
};

const paperTones = ["bg-white", "bg-rev-blue", "bg-rev-pink", "bg-rev-yellow"] as const;

export function QuotePaper({
  revision,
  vendor,
  scope,
  meta,
  tone,
  className,
  children,
}: {
  revision: Revision;
  vendor: string;
  scope: string;
  meta?: string[];
  tone?: (typeof paperTones)[number];
  className?: string;
  children?: React.ReactNode;
}) {
  const bg = tone ?? paperTones[(revision.n - 1) % paperTones.length];
  return (
    <article className={cn("border-[1.5px] border-ink px-4 pb-4", bg, className)}>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b-[1.5px] border-ink py-2.5 text-sm font-bold tnum">
        <span>Revision {revision.n}</span>
        <span className="ms-auto text-base">{pkr(revision.price)}</span>
        <span className="text-end sm:min-w-28">
          {revision.delta === undefined ? "Original quote" : pkrDelta(revision.delta)}
        </span>
      </div>
      <Display as="h3" className="mt-3 text-[1.6rem]">
        {vendor}
      </Display>
      <p className="mt-1">{scope}</p>
      {meta && meta.length > 0 && (
        <p className="mt-2 text-sm">
          {meta.map((m, i) => (
            <span key={i}>
              {i > 0 && <span aria-hidden> · </span>}
              {m}
            </span>
          ))}
        </p>
      )}
      {children}
    </article>
  );
}

/** Stack of revisions: latest on top, earlier papers peek out up-left. */
export function QuoteStack({
  vendor,
  scope,
  meta,
  revisions,
  className,
}: {
  vendor: string;
  scope: string;
  meta?: string[];
  revisions: Revision[];
  className?: string;
}) {
  const offset = 22;
  const latest = revisions[revisions.length - 1]!;
  return (
    <div
      className={cn("relative", className)}
      style={{ paddingTop: (revisions.length - 1) * 38, paddingInlineStart: (revisions.length - 1) * offset }}
    >
      {revisions.slice(0, -1).map((r, i) => (
        <div
          key={r.n}
          aria-hidden
          className={cn(
            "absolute border-[1.5px] border-ink px-4 py-2 text-sm font-bold tnum",
            paperTones[(r.n - 1) % paperTones.length],
          )}
          style={{
            top: i * 38,
            insetInlineStart: i * offset,
            width: `calc(100% - ${(revisions.length - 1) * offset}px)`,
            height: 150,
          }}
        >
          <div className="flex gap-4">
            <span>Revision {r.n}</span>
            <span className="ms-auto">{pkr(r.price)}</span>
            <span className="min-w-28 text-end">{r.delta === undefined ? "Original quote" : pkrDelta(r.delta)}</span>
          </div>
        </div>
      ))}
      <QuotePaper revision={latest} vendor={vendor} scope={scope} meta={meta} className="relative" />
      <p className="sr-only">
        {revisions.length} revisions. Earlier: {revisions.slice(0, -1).map((r) => `Revision ${r.n} ${pkr(r.price)}`).join(", ")}.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Booking ticket — only a confirmed booking gets the notched stub     */
/* ------------------------------------------------------------------ */

export function BookingTicket({
  bookingId,
  callTime,
  activity,
  vendor,
  advance,
  stamp = true,
  animateStamp = false,
  className,
}: {
  bookingId: string;
  callTime: string;
  activity: string;
  vendor: string;
  advance: number;
  stamp?: boolean;
  animateStamp?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("relative flex flex-col border-[1.5px] border-ink bg-white sm:flex-row", className)}>
      {/* Outlined chevron notches: a paper-coloured diamond centred on each edge, with only its inward borders drawn */}
      <span
        aria-hidden
        className="absolute top-1/2 -left-2.5 size-5 -translate-y-1/2 rotate-45 border-t-[1.5px] border-r-[1.5px] border-ink bg-paper"
      />
      <span
        aria-hidden
        className="absolute top-1/2 -right-2.5 size-5 -translate-y-1/2 rotate-45 border-b-[1.5px] border-l-[1.5px] border-ink bg-paper"
      />
      <div className="flex-1 p-6 sm:p-8">
        <p className="text-sm font-bold tnum">
          Booking {bookingId} / {callTime} call
        </p>
        <Display as="h2" className="mt-2 text-[2.25rem]">
          {activity}
        </Display>
        <p className="mt-2 text-lg">{vendor}</p>
        <p className="mt-5 font-bold tnum">Protected advance paid: {pkr(advance)}</p>
      </div>
      <div className="flex items-center justify-center border-t-[1.5px] border-dashed border-ink/60 p-6 sm:w-72 sm:border-t-0 sm:border-s-[1.5px]">
        {stamp && <BookedStamp animate={animateStamp} />}
      </div>
    </div>
  );
}

export function BookedStamp({ animate, className }: { animate?: boolean; className?: string }) {
  return (
    <div
      role="img"
      aria-label="Booked"
      className={cn(
        "inline-flex -rotate-6 flex-col items-center border-[3px] border-error px-6 py-2 text-error",
        animate && "animate-stamp",
        className,
      )}
    >
      <span className="font-display text-[1.9rem] tracking-wide">BOOKED</span>
      <span lang="ur" dir="rtl" className="font-urdu text-2xl leading-[1.6]">
        بُک ہو گیا
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Simple grouped bar chart (Requests vs bookings)                     */
/* ------------------------------------------------------------------ */

export function BarChart({
  data,
  series = ["Requests", "Bookings"],
  height = 280,
  className,
}: {
  data: { label: string; a: number; b: number }[];
  series?: [string, string];
  height?: number;
  className?: string;
}) {
  const max = Math.max(...data.flatMap((d) => [d.a, d.b])) * 1.1;
  return (
    <figure className={className}>
      <figcaption className="mb-4 flex gap-5 text-sm font-bold text-muted">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-ink" /> {series[0]}
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-gel" /> {series[1]}
        </span>
      </figcaption>
      <div className="relative" style={{ height }}>
        {[0.25, 0.5, 0.75, 1].map((g) => (
          <div key={g} aria-hidden className="absolute inset-x-0 border-t border-line" style={{ bottom: `${g * 100}%` }} />
        ))}
        <div className="relative flex h-full items-end justify-around gap-2 px-2">
          {data.map((d) => (
            <div key={d.label} className="flex h-full flex-1 items-end justify-center gap-1">
              <div
                className="w-[28%] max-w-8 bg-ink"
                style={{ height: `${(d.a / max) * 100}%` }}
                title={`${series[0]}: ${d.a}`}
              />
              <div
                className="w-[28%] max-w-8 bg-gel"
                style={{ height: `${(d.b / max) * 100}%` }}
                title={`${series[1]}: ${d.b}`}
              />
            </div>
          ))}
        </div>
      </div>
      <div className="mt-2 flex justify-around px-2 text-xs font-bold text-muted">
        {data.map((d) => (
          <span key={d.label} className="flex-1 text-center">
            {d.label}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>
          {series[0]} and {series[1]} by month
        </caption>
        <thead>
          <tr>
            <th scope="col">Month</th>
            <th scope="col">{series[0]}</th>
            <th scope="col">{series[1]}</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}>
              <th scope="row">{d.label}</th>
              <td>{d.a}</td>
              <td>{d.b}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
