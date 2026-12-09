import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { loadOrError, rupees } from "@/lib/api/load";
import { formatDate, getMyPlans } from "@/lib/api/plans";
import { PlanStatusPill } from "@/components/plan/status";
import { pkr } from "@/lib/cn";
import { readPlan } from "@/lib/plan-draft";

export const metadata: Metadata = { title: "My plans · MEHFLIX" };

export default async function MyPlansPage() {
  const [loaded, draft] = await Promise.all([loadOrError(getMyPlans, { signInNext: "/host/plans" }), readPlan()]);

  return (
    <div>
      <PageHeader
        title="My plans"
        subtitle="Everything you’ve sent to the Mehflix team, and where each one is."
        actions={<ButtonLink href="/plan">{draft?.items.length ? "Continue my plan" : "Plan a new event"}</ButtonLink>}
      />

      {draft && draft.items.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-[1.5px] border-ink bg-rev-yellow px-4 py-3">
          <p className="text-sm">
            <strong>You have a plan that isn’t sent yet</strong> with {draft.items.length} {draft.items.length === 1 ? "vendor" : "vendors"}.
          </p>
          <Link href="/plan" className="min-h-11 content-center text-sm font-bold underline">
            Review and send
          </Link>
        </div>
      )}

      {!loaded.ok ? (
        <LoadError message={loaded.message} retryHref="/host/plans" />
      ) : loaded.data.length === 0 ? (
        <EmptyState
          title="No plans sent yet"
          body="Pick vendors you like, then send your plan. Our team confirms them and gets you one price."
          action={<ButtonLink href="/plan">Start a plan</ButtonLink>}
        />
      ) : (
        <ul className="grid gap-3">
          {loaded.data.map((p) => (
            <li key={p.id}>
              <Link href={`/host/plans/${p.id}`} className="group flex flex-wrap items-start justify-between gap-4 border border-line bg-white p-4 hover:border-ink md:p-5">
                <div className="min-w-0">
                  <p className="font-display text-[1.4rem] leading-tight group-hover:underline">{p.event.title}</p>
                  <p className="mt-1 text-sm text-muted tnum">
                    {[p.event.type, p.event.city, formatDate(p.event.startsAt), p.event.guestCount ? `${p.event.guestCount} guests` : null, `${p.itemCount} ${p.itemCount === 1 ? "vendor" : "vendors"}`]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <div className="text-end">
                  <PlanStatusPill status={p.status} />
                  {p.latestProposal && p.status !== "cancelled" && (
                    <p className="mt-2 font-bold tnum">{pkr(rupees(p.latestProposal.totalMinor))}</p>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
