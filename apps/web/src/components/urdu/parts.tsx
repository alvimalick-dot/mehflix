import type { RunStatus, Tier } from "@/components/ui";
import { cn } from "@/lib/cn";
import { ur, urNum } from "@/lib/i18n-ur";
import { UrHeading } from "./shell";

/* ------------------------------------------------------------------ */
/* Status pill — same colours as the shared StatusPill, but without    */
/* the directional "↳" glyph, which does not mirror in RTL.            */
/* ------------------------------------------------------------------ */

const pillStyles: Record<RunStatus, string> = {
  quotes: "bg-rev-blue text-ink",
  booked: "bg-paper text-ink",
  waiting: "bg-rev-yellow text-ink",
  add: "bg-white text-gel border-[1.5px] border-ink",
  draft: "bg-white text-muted border border-line",
  declined: "bg-rev-pink text-ink",
  expired: "bg-line text-muted",
  paid: "bg-ink text-white",
};

export function UrPill({ status, label, className }: { status: RunStatus; label: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex min-h-8 items-center rounded-full px-4 text-sm leading-[1.9] font-bold whitespace-nowrap",
        pillStyles[status],
        className,
      )}
    >
      {label}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Run sheet — time leads on the right in Urdu                          */
/* ------------------------------------------------------------------ */

export function UrRunSheet({ className }: { className?: string }) {
  const rs = ur.runSheet;
  return (
    <div className={cn("border-[1.5px] border-ink bg-white", className)}>
      <div className="bg-ink px-4 py-3 text-white md:px-5">
        <UrHeading as="h2" className="text-[1.6rem] leading-[1.9] text-white md:text-[1.75rem]">
          {rs.title}
        </UrHeading>
        <p className="text-white/85">{rs.meta}</p>
      </div>
      <table className="w-full border-collapse text-start">
        <thead className="max-md:sr-only">
          <tr className="border-b-[1.5px] border-ink text-sm text-muted">
            <th scope="col" className="px-4 py-1.5 text-start font-normal md:px-5">
              {rs.time}
            </th>
            <th scope="col" className="px-3 py-1.5 text-start font-normal">
              {rs.activity}
            </th>
            <th scope="col" className="hidden px-3 py-1.5 text-start font-normal md:table-cell">
              {rs.slot}
            </th>
            <th scope="col" className="px-3 py-1.5 text-start font-normal">
              {rs.status}
            </th>
          </tr>
        </thead>
        <tbody>
          {rs.lines.map((l) => (
            <tr key={l.time} className="border-b-[1.5px] border-ink last:border-b-[3px] last:border-double">
              <td className="w-14 ps-4 pe-1 py-2.5 align-top font-bold tnum md:w-28 md:px-5 md:align-middle">
                <time>{urNum(l.time)}</time>
              </td>
              <td className="px-3 py-2.5 font-bold md:font-normal">
                {l.activity}
                <div className="text-sm font-normal text-muted md:hidden">{l.slot}</div>
              </td>
              <td className="hidden px-3 py-2.5 md:table-cell">{l.slot}</td>
              <td className="py-2.5 pe-3 text-end md:w-52 md:ps-3 md:text-start">
                {l.status === "add" ? (
                  <a
                    href="/search"
                    className="inline-flex min-h-8 items-center text-xs font-bold text-gel md:min-w-44 md:rounded-full md:border-[1.5px] md:border-ink md:px-4 md:text-sm md:text-ink"
                  >
                    {l.label}
                  </a>
                ) : (
                  <UrPill
                    status={l.status}
                    label={l.label}
                    className="w-24 justify-center px-2 text-xs md:w-auto md:min-w-44 md:justify-start md:px-4 md:text-sm"
                  />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Trust wristband — mirrored: stripe on the right (start), tear-off   */
/* tab on the left (end) with its dashed rule on the inner (start)    */
/* side. The shared TrustBand uses a physical border-l for that rule.  */
/* ------------------------------------------------------------------ */

export function UrTrustBand({ tier, size = "md", className }: { tier: Tier; size?: "sm" | "md"; className?: string }) {
  const cfg = {
    listed: { stripe: "bg-white", body: "bg-white", icon: "" },
    verified: { stripe: "bg-ink", body: "bg-rev-blue", icon: "✓" },
    trusted: { stripe: "bg-marquee", body: "bg-rev-pink", icon: "★" },
  }[tier];
  return (
    <span
      className={cn(
        "inline-flex items-stretch border-[1.5px] border-ink",
        size === "sm" ? "h-9 text-sm [&>span:nth-child(2)]:px-2" : "h-10 min-w-48 text-[15px]",
        className,
      )}
    >
      <span className={cn("w-4 shrink-0", cfg.stripe)} aria-hidden />
      <span className={cn("flex flex-1 items-center gap-2 px-3 leading-none font-bold whitespace-nowrap", cfg.body)}>
        {cfg.icon && <span aria-hidden>{cfg.icon}</span>}
        {ur.tiers[tier]}
      </span>
      <span className={cn("w-4 shrink-0 border-s-[1.5px] border-dashed border-ink/70", cfg.body)} aria-hidden />
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Loading / empty / error previews shown under each board              */
/* ------------------------------------------------------------------ */

export function UrStateStrip({ className }: { className?: string }) {
  const s = ur.states;
  return (
    <div className={cn("no-print grid gap-3 sm:grid-cols-3 md:gap-4", className)} aria-label="ڈیٹا کی حالتیں">
      <div role="status" className="border border-line bg-white p-4">
        <div className="text-sm font-bold">{s.loading}</div>
        <div className="mt-3 h-2.5 w-full animate-skeleton bg-line" />
        <div className="mt-2 h-2.5 w-11/12 animate-skeleton bg-line" />
      </div>
      <div className="border border-line bg-white p-4">
        <div className="text-sm font-bold">{s.empty}</div>
        <p className="mt-1 text-sm text-muted">{s.emptyBody}</p>
      </div>
      <div className="border border-line bg-white p-4">
        <button type="button" className="text-sm font-bold text-error hover:underline">
          {s.retry}
        </button>
        <p className="mt-1 text-sm text-muted">{s.retryBody}</p>
      </div>
    </div>
  );
}
