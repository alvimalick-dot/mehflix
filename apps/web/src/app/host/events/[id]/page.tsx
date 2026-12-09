import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EventRunSheet } from "@/components/host/event-run-sheet";
import { ButtonLink, Display, PageHeader, StateStrip } from "@/components/ui";
import { cn, pkr } from "@/lib/cn";
import { eventById } from "@/lib/mock";
import { extrasFor } from "@/lib/mock-host";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return { title: eventById(id)?.name ?? "Event" };
}

function Panel({ title, className, children }: { title: string; className?: string; children: React.ReactNode }) {
  return (
    <section
      className={cn(
        "border-t-[1.5px] border-ink pt-4 sm:min-h-44 sm:border-[1.5px] sm:bg-white sm:p-4",
        className,
      )}
    >
      <Display as="h2" className="text-[1.75rem]">
        {title}
      </Display>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const event = eventById(id);
  if (!event) notFound();
  const x = extrasFor(event);
  const pct = Math.min(100, Math.round((x.spent / x.budgetCap) * 100));

  return (
    <div className="pb-24 sm:pb-0">
      <PageHeader
        crumbs={[{ label: "My events", href: "/host/events" }, { label: event.name }]}
        title={event.name}
        subtitle={
          <>
            {x.dateLabel}
            <span aria-hidden className="px-3">·</span>
            {event.city}
            <span aria-hidden className="px-3">·</span>
            {event.guests} guests
          </>
        }
        actions={
          <div className="hidden gap-5 sm:flex">
            <ButtonLink href={`/host/events/${event.id}/show-day`} variant="secondary" className="w-50">
              Show-day mode
            </ButtonLink>
            <ButtonLink href="/host/quotes" className="w-52">
              Request quotes
            </ButtonLink>
          </div>
        }
      />

      <EventRunSheet eventId={event.id} title={event.name} dayLabel={x.dayLabel} lines={event.lines} />

      <div className="mt-4 grid grid-cols-2 gap-2 sm:mt-5 sm:flex">
        <ButtonLink href={`/host/events/${event.id}/lines/new`} variant="secondary" className="sm:w-48">
          <span aria-hidden>+</span> Add a line
        </ButtonLink>
        <ButtonLink href={`/host/events/${event.id}/show-day`} variant="secondary" className="sm:hidden">
          Show-day mode
        </ButtonLink>
      </div>

      <div className="mt-6 grid gap-6 sm:mt-8 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3">
        <Panel title="Budget" className="border-t-0 pt-0 sm:border-t-[1.5px] sm:pt-4">
          <p className="tnum">
            {pkr(x.spent)} of {pkr(x.budgetCap)}
          </p>
          <div
            role="progressbar"
            aria-label="Budget committed"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            aria-valuetext={`${pct}% of budget committed`}
            className="mt-4 h-2 w-full bg-line"
          >
            <div className="h-full bg-gel" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2 text-sm text-muted tnum">{pct}% committed</p>
        </Panel>
        <Panel title="Shortlist">
          {x.shortlist.length > 0 ? (
            <p>{x.shortlist.join(" · ")}</p>
          ) : (
            <p className="text-muted">No vendors shortlisted yet.</p>
          )}
        </Panel>
        <Panel title="Team members" className="hidden sm:block">
          <ul>
            {x.team.map((m) => (
              <li key={m.name}>
                {m.name} · {m.role}
              </li>
            ))}
          </ul>
          <Link href="/host/company" className="mt-2 inline-flex min-h-11 items-center gap-2 font-bold text-gel hover:underline">
            Manage team <span aria-hidden>→</span>
          </Link>
        </Panel>
      </div>

      <StateStrip empty="No sessions or quotes yet" error="Couldn't load the event" />

      {/* Mobile sticky action */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t-[1.5px] border-ink bg-white p-4 sm:hidden">
        <ButtonLink href="/host/quotes" size="lg" className="w-full">
          Request quotes
        </ButtonLink>
      </div>
    </div>
  );
}
