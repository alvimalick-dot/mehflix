import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { PlanStatusPill } from "@/components/plan/status";
import { loadOrError } from "@/lib/api/load";
import { formatDate, getTeamPlans, PLAN_STATUS_LABEL, type PlanStatus } from "@/lib/api/plans";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Plans · Mehflix team" };

const FILTERS: { label: string; status?: PlanStatus }[] = [
  { label: "All" },
  { label: "New", status: "submitted" },
  { label: "In review", status: "in_review" },
  { label: "Proposal sent", status: "proposal_sent" },
  { label: "Counter-offers", status: "negotiating" },
  { label: "Awaiting payment", status: "accepted" },
  { label: "Booked", status: "booked" },
];

export default async function TeamPlansPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const status = typeof sp.status === "string" && sp.status in PLAN_STATUS_LABEL ? (sp.status as PlanStatus) : undefined;
  const mine = sp.mine === "1";
  // One request for everything (respecting "mine"); counts and the filtered list both come from it.
  const all = await loadOrError(() => getTeamPlans({ mine }), { signInNext: "/team/plans" });
  const loaded = all.ok ? { ...all, data: status ? all.data.filter((p) => p.status === status) : all.data } : all;
  const count = (s?: PlanStatus) => (all.ok ? (s ? all.data.filter((p) => p.status === s).length : all.data.length) : null);
  const href = (s?: PlanStatus, m = mine) => {
    const q = new URLSearchParams({ ...(s ? { status: s } : {}), ...(m ? { mine: "1" } : {}) }).toString();
    return q ? `/team/plans?${q}` : "/team/plans";
  };

  return (
    <div>
      <PageHeader title="Plans" subtitle="Customer plans to confirm, price and book." />
      <nav aria-label="Filter plans" className="mb-6 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.label}
            href={href(f.status)}
            aria-current={f.status === status ? "page" : undefined}
            className={cn("inline-flex min-h-11 items-center border px-4 text-sm font-bold", f.status === status ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink")}
          >
            {f.label}
            {count(f.status) !== null && (
              <span className={cn("ms-2 tnum", f.status === "submitted" && count(f.status)! > 0 && f.status !== status ? "rounded-full bg-marquee px-2 text-white" : "opacity-70")}>
                {count(f.status)}
              </span>
            )}
          </Link>
        ))}
        <Link href={href(status, !mine)} className={cn("ms-auto inline-flex min-h-11 items-center border px-4 text-sm font-bold", mine ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink")}>
          {mine ? "✓ Assigned to me" : "Assigned to me"}
        </Link>
      </nav>

      {!loaded.ok ? (
        <LoadError message={loaded.message} retryHref={href(status)} />
      ) : loaded.data.length === 0 ? (
        <EmptyState title="No plans here" body="New customer plans appear here as soon as they’re sent." />
      ) : (
        <div className="overflow-x-auto border border-line bg-white">
          <table className="w-full min-w-200 text-sm">
            <thead className="border-b-[1.5px] border-ink text-start">
              <tr>
                <th scope="col" className="px-3 py-3 text-start">Event</th>
                <th scope="col" className="px-3 py-3 text-start">Customer</th>
                <th scope="col" className="px-3 py-3 text-start">First day</th>
                <th scope="col" className="px-3 py-3 text-start">Vendors</th>
                <th scope="col" className="px-3 py-3 text-start">Planner</th>
                <th scope="col" className="px-3 py-3 text-start">Status</th>
              </tr>
            </thead>
            <tbody>
              {loaded.data.map((p) => (
                <tr key={p.id} className="border-b border-line last:border-0 hover:bg-paper">
                  <td className="px-3 py-3">
                    <Link href={`/team/plans/${p.id}`} className="font-bold hover:underline">
                      {p.event.title}
                    </Link>
                    <div className="text-muted">{[p.event.type, p.event.city, p.event.guestCount ? `${p.event.guestCount} guests` : null].filter(Boolean).join(" · ")}</div>
                  </td>
                  <td className="px-3 py-3">{p.customer}</td>
                  <td className="px-3 py-3 tnum">{formatDate(p.event.startsAt)}</td>
                  <td className="px-3 py-3 tnum">{p.itemCount}</td>
                  <td className="px-3 py-3">{p.coordinator ?? <span className="text-muted">Unassigned</span>}</td>
                  <td className="px-3 py-3">
                    <PlanStatusPill status={p.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
