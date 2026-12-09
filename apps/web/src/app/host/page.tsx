import type { Metadata } from "next";
import Link from "next/link";
import { EventRunSheet } from "@/components/host/event-run-sheet";
import { ButtonLink, Card, PageHeader, StatCard, StateStrip, TrustBand } from "@/components/ui";
import { pkr } from "@/lib/cn";
import { hostEvents, quotes } from "@/lib/mock";
import { extrasFor } from "@/lib/mock-host";

export const metadata: Metadata = { title: "Overview" };

const pad = (n: number) => String(n).padStart(2, "0");

export default function HostOverviewPage() {
  const next = hostEvents[0]!;
  const x = extrasFor(next);
  const allLines = hostEvents.flatMap((e) => e.lines);
  const quotesIn = allLines.filter((l) => l.status === "quotes").length;
  const booked = allLines.filter((l) => l.status === "booked" || l.status === "paid").length;
  const open = allLines.filter((l) => l.status === "add" || l.status === "waiting").length;

  return (
    <div>
      <PageHeader
        title="Overview"
        subtitle={`Next up: ${next.name} · ${next.city} · ${next.dates}`}
        actions={
          <>
            <ButtonLink href="/host/events" variant="secondary">
              My events
            </ButtonLink>
            <ButtonLink href="/host/events/new">
              <span aria-hidden>+</span> Create event
            </ButtonLink>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard inverted label="Upcoming events" value={pad(hostEvents.length)} note="Next in February" />
        <StatCard label="Lines with quotes in" value={pad(quotesIn)} note="Ready to compare" />
        <StatCard label="Booked lines" value={pad(booked)} note="Advance protected" />
        <StatCard label="Lines to fill" value={pad(open)} note="Add a vendor or wait for quotes" />
      </div>

      <section aria-labelledby="next-event" className="mt-10">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="next-event" className="font-display text-[1.75rem]">
              Next event
            </h2>
            <p className="text-muted tnum">
              {x.dateLabel} · {next.guests} guests · {pkr(x.spent)} of {pkr(x.budgetCap)} committed
            </p>
          </div>
          <Link href={`/host/events/${next.id}`} className="inline-flex min-h-11 items-center gap-2 font-bold text-gel hover:underline">
            Open event <span aria-hidden>→</span>
          </Link>
        </div>
        <EventRunSheet eventId={next.id} title={next.name} dayLabel={x.dayLabel} lines={next.lines} />
      </section>

      <div className="mt-10 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card
          title="Open quotes"
          action={
            <Link href="/host/quotes" className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-gel hover:underline">
              All quotes <span aria-hidden>→</span>
            </Link>
          }
          bodyClassName="pt-2 md:pt-2"
        >
          <ul className="divide-y divide-line">
            {quotes.map((q) => {
              const latest = q.revisions[q.revisions.length - 1]!;
              return (
                <li key={q.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{q.vendor}</p>
                    <p className="text-sm text-muted tnum">
                      {q.slot} · Revision {latest.n} · Valid until {q.validUntil}
                    </p>
                  </div>
                  <TrustBand tier={q.tier} size="sm" className="hidden sm:inline-flex" />
                  <p className="w-32 text-right font-bold tnum">{pkr(latest.price)}</p>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card title="Other events" bodyClassName="pt-2 md:pt-2">
          <ul className="divide-y divide-line">
            {hostEvents.slice(1).map((e) => (
              <li key={e.id}>
                <Link href={`/host/events/${e.id}`} className="group block py-3">
                  <span className="block font-bold group-hover:underline">{e.name}</span>
                  <span className="text-sm text-muted tnum">
                    {e.city} · {e.dates} · {e.guests} guests · {e.stage}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <ButtonLink href="/host/events/new" variant="secondary" className="mt-3 w-full">
            <span aria-hidden>+</span> Create event
          </ButtonLink>
        </Card>
      </div>

      <StateStrip empty="No events yet" error="Couldn't load your overview" emptyAction="Create event" />
    </div>
  );
}
