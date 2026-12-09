import Link from "next/link";
import { BoxField, ButtonLink, Card, Display, EmptyState, TrustBand, type Tier } from "@/components/ui";
import type { Revision } from "@/components/ui/production";
import { cn, pkr, pkrDelta } from "@/lib/cn";
import { requestStatusLabel, tierNotes } from "@/lib/partner-ui";
import type { PartnerRequest } from "@/lib/types/partner";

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

/** Request list with the active item outlined. */
export function RequestList({ requests, activeId, className }: { requests: PartnerRequest[]; activeId?: string; className?: string }) {
  return (
    <ul className={cn("flex flex-col gap-3", className)}>
      {requests.map((r) => (
        <li key={r.id}>
          <RequestItem request={r} active={r.id === activeId} />
        </li>
      ))}
    </ul>
  );
}

function RequestItem({ request: r, active }: { request: PartnerRequest; active: boolean }) {
  return (
    <Link
      href={`/partner/requests/${r.id}`}
      aria-current={active ? "page" : undefined}
      className={cn(
        "block border bg-white px-3 py-2.5 hover:border-ink",
        active ? "border-[1.5px] border-ink" : "border-line",
      )}
    >
      <span className="flex items-center gap-1.5 text-xs font-bold text-muted">
        {r.status === "new" && <span aria-hidden className="h-2 w-2 rounded-full bg-ink" />}
        {r.event}
      </span>
      <span className="mt-0.5 block text-[15px] tnum">
        <span className="font-bold">{requestStatusLabel[r.status]}</span> · {r.date}
        {r.session && ` · ${r.session}`}
      </span>
    </Link>
  );
}

/** Coloured revision rows, latest last. */
export function RevisionHistory({ revisions, detailed, className }: { revisions: Revision[]; detailed?: boolean; className?: string }) {
  const tones = ["bg-white", "bg-rev-blue", "bg-rev-pink", "bg-rev-yellow"];
  if (detailed) {
    return (
      <ol className={cn("flex flex-col gap-4", className)}>
        {revisions.map((r) => (
          <li key={r.n} className={cn("border-[1.5px] border-ink px-3 py-3", tones[(r.n - 1) % tones.length])}>
            <div className="flex justify-between gap-4 font-bold tnum">
              <span>Revision {r.n}</span>
              <span>{pkr(r.price)}</span>
            </div>
            <p className="mt-3 text-sm text-muted tnum">{r.delta === undefined ? "Original quote" : pkrDelta(r.delta)}</p>
          </li>
        ))}
      </ol>
    );
  }
  return (
    <section className={cn("border-[1.5px] border-ink bg-white p-2.5", className)} aria-label="Revision history">
      <h3 className="px-0.5 pb-2 text-lg font-bold">
        Revision history
      </h3>
      <table className="w-full text-[15px] tnum">
        <caption className="sr-only">Quote revisions and prices</caption>
        <tbody>
          {revisions.map((r) => (
            <tr key={r.n} className={tones[(r.n - 1) % tones.length]}>
              <th scope="row" className="px-2 py-0.5 text-left font-bold">
                Revision {r.n}
                {r.n === revisions.length && <span className="sr-only"> (latest)</span>}
              </th>
              <td className="px-2 py-0.5 text-right">{pkr(r.price)}</td>
            </tr>
          ))}
        </tbody>
      </table>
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

/* ------------------------------------------------------------------ */
/* Request inbox: list + detail                                        */
/* ------------------------------------------------------------------ */

export function RequestDetail({ request: r, className }: { request: PartnerRequest; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {r.session && <BoxField label="Session">{r.session}</BoxField>}
      <BoxField label="Venue">{r.venue || "Not set yet"}</BoxField>
      {r.packageName && <BoxField label="Package">{r.packageName}</BoxField>}
      <BoxField label="Message from the client">
        <span className="whitespace-pre-line">{r.message || "No message"}</span>
      </BoxField>
    </div>
  );
}

/** Desktop: list beside the selected request. Phone: list only, or detail only. */
export function RequestInbox({
  requests,
  selected,
  phoneView,
}: {
  requests: PartnerRequest[];
  selected?: PartnerRequest;
  phoneView: "list" | "detail";
}) {
  if (!selected) {
    return (
      <EmptyState
        title="No quote requests yet"
        body="When a client asks you for a quote, it appears here."
      />
    );
  }
  return (
    <div className="grid items-stretch gap-5 lg:grid-cols-[1fr_1.85fr]">
      <Card title="All requests" className={cn(phoneView === "detail" && "max-sm:hidden")}>
        <RequestList requests={requests} activeId={selected.id} />
      </Card>
      <Card
        title={selected.event}
        className={cn("flex flex-col", phoneView === "list" && "max-sm:hidden")}
        bodyClassName="flex flex-1 flex-col"
      >
        <p className="-mt-2 mb-4 text-sm text-muted tnum">
          {requestStatusLabel[selected.status]} · {selected.date}
        </p>
        <RequestDetail request={selected} />
        <div className="mt-10 flex flex-wrap justify-end gap-3 lg:mt-auto lg:pt-16">
          {selected.status === "sent" ? (
            <>
              <ButtonLink href={`/partner/requests/${selected.id}/revisions`} variant="secondary" className="w-full sm:w-52">
                Revision history
              </ButtonLink>
              <ButtonLink href={`/partner/requests/${selected.id}/quote`} className="w-full sm:w-52">
                Revise quote
              </ButtonLink>
            </>
          ) : (
            <ButtonLink href={`/partner/requests/${selected.id}/quote`} className="w-full sm:w-52">
              Send quote
            </ButtonLink>
          )}
        </div>
      </Card>
    </div>
  );
}
