import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Display } from "@/components/ui";
import {
  ActionBar,
  ActionLink,
  CueTable,
  NowNextBand,
  RiskNote,
  ShowHeader,
  StateLinks,
} from "@/components/showday";
import { eventById } from "@/lib/mock";
import { delayReview, eventDate, showDayOrder, showDayStates } from "@/lib/mock-showday";
import type { ShowDayKey } from "@/lib/types/showday";

export const metadata: Metadata = { title: "Show-day" };

const stateNames: Record<ShowDayKey, string> = {
  live: "Show-day mode",
  "crew-on-site": "Crew on site",
  "review-delay": "Review delay impact",
  updated: "Updated",
  acknowledged: "Vendor acknowledged",
  complete: "Sound check complete",
};

export default async function ShowDayPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ state?: string }>;
}) {
  const { id } = await params;
  const { state } = await searchParams;
  const event = eventById(id);
  if (!event) notFound();

  const base = `/host/events/${id}`;
  const key: ShowDayKey = showDayOrder.includes(state as ShowDayKey) ? (state as ShowDayKey) : "live";
  const day = (eventDate[id] ?? event.dates).replace(/ \d{4}$/, "");
  const subtitle = `${event.name} · ${day} · ${event.city}`;

  const states = (
    <StateLinks
      label="Show-day states"
      active={key}
      items={showDayOrder.map((k) => ({ key: k, label: stateNames[k], href: `${base}/show-day?state=${k}` }))}
    />
  );

  if (key === "review-delay") {
    const p = delayReview.proposal;
    return (
      <div className="md:pb-10">
        <ShowHeader back={{ href: base, label: <><span className="hidden md:inline">Event run sheet</span><span className="md:hidden">Run sheet</span></> }} title="Review delay" subtitle={delayReview.subtitle} />

        <section aria-labelledby="proposal" className="border-[1.5px] border-ink bg-rev-pink p-3 md:pb-7">
          <p className="text-sm font-bold md:text-base">{p.eyebrow}</p>
          <Display as="h2" className="mt-3 text-[1.6rem] md:text-[1.75rem]">
            <span id="proposal">{p.cue}</span>
          </Display>
          <p className="mt-2 text-lg tnum md:text-xl">
            <span className="sr-only">Moves from </span>
            {p.from} <span aria-hidden>→</span>
            <span className="sr-only"> to </span> {p.to}
            <span aria-hidden className="px-3">
              ·
            </span>
            {p.delta}
          </p>
        </section>

        <Display as="h2" className="mt-6 text-[1.75rem] md:mt-10">
          Impact on later cues
        </Display>
        <ul className="mt-3 border-[1.5px] border-ink bg-white md:mt-6">
          {delayReview.impacts.map((im) => (
            <li
              key={im.title}
              className="border-b-[1.5px] border-ink px-3 py-2 last:border-b-0 md:grid md:min-h-22 md:grid-cols-[1fr_1fr] md:items-start md:py-3.5"
            >
              <div>
                <p className="font-bold tnum">{im.title}</p>
                {"from" in im && im.from ? (
                  <p className="mt-1 tnum">
                    {im.from} <span aria-hidden>→</span>
                    <span className="sr-only">to</span> {im.to}
                  </p>
                ) : null}
                {"warning" in im && im.warning ? <p className="mt-1 text-error tnum">{im.warning}</p> : null}
              </div>
              <p className="mt-1 text-sm text-muted md:mt-7">{im.owner}</p>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-muted md:mt-8">{delayReview.note}</p>

        <ActionBar className="md:mt-24">
          <ActionLink href={`${base}/show-day?state=updated`}>Update run sheet</ActionLink>
          <ActionLink href={`${base}/show-day?state=live`} variant="secondary">
            Cancel
          </ActionLink>
        </ActionBar>
        {states}
      </div>
    );
  }

  const s = showDayStates[key];
  return (
    <div className="md:pb-10">
      <ShowHeader back={{ href: base, label: <><span className="hidden md:inline">Event run sheet</span><span className="md:hidden">Run sheet</span></> }} title="Show-day" subtitle={subtitle} />

      <NowNextBand now={s.now} next={s.next} />

      <Display as="h2" className="mt-6 text-[1.75rem] md:mt-7">
        Today’s cues
      </Display>
      <div className="mt-3 grid items-start gap-5 md:mt-4 lg:grid-cols-[1fr_380px] lg:gap-4">
        <div aria-live="polite">
          <CueTable cues={s.cues} />
        </div>
        <RiskNote {...s.risk} />
      </div>

      <p className="mt-4 text-sm text-muted tnum md:hidden">{s.footer}</p>
      <ActionBar>
        {s.actions.map((a) => (
          <ActionLink key={a.label} href={a.href.replace("{base}", base)} variant={a.variant}>
            {a.check && <span aria-hidden>✓</span>}
            {a.label}
          </ActionLink>
        ))}
      </ActionBar>
      <p className="mt-12 hidden text-sm text-muted tnum md:block">{s.footer}</p>
      {states}
    </div>
  );
}
