"use client";

import { useRef, useState } from "react";
import { cn } from "@/lib/cn";

type Row = { cue: string; title: string; status?: string; active?: boolean };
type Scene = {
  tab: string;
  eyebrow: string;
  title: string;
  tone: string; // card + active row + active tab colour
  rows: Row[];
};

const scenes: Scene[] = [
  {
    tab: "Run sheet",
    eyebrow: "Brand Futures 2027",
    title: "Show-day",
    tone: "bg-rev-yellow",
    rows: [
      { cue: "08:40", title: "Load-in", status: "On site" },
      { cue: "09:00", title: "Sound check", status: "Next", active: true },
      { cue: "10:00", title: "Keynote", status: "At risk" },
    ],
  },
  {
    tab: "Quotes",
    eyebrow: "Sonic Craft PK",
    title: "Quote changes",
    tone: "bg-rev-blue",
    rows: [
      { cue: "Rev 03", title: "Previous quote", status: "Baseline" },
      { cue: "Rev 04", title: "PKR 8,000 less", status: "Updated", active: true },
      { cue: "Terms", title: "Two not stated", status: "Review" },
    ],
  },
  {
    tab: "Call sheets",
    eyebrow: "Revision 03 · Sound & lights",
    title: "Vendor call sheet",
    tone: "bg-rev-pink",
    rows: [
      { cue: "09:20", title: "Sound check" },
      { cue: "Crew", title: "Sonic Craft PK", active: true },
      { cue: "Share", title: "WhatsApp preview" },
    ],
  },
];

export function CueDesk({ className }: { className?: string }) {
  const [index, setIndex] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const scene = scenes[index];

  function onKeyDown(e: React.KeyboardEvent) {
    const last = scenes.length - 1;
    const next =
      e.key === "ArrowRight" ? (index === last ? 0 : index + 1)
      : e.key === "ArrowLeft" ? (index === 0 ? last : index - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? last
      : null;
    if (next === null) return;
    e.preventDefault();
    setIndex(next);
    tabs.current[next]?.focus();
  }

  return (
    <div className={cn("rounded-2xl bg-ink p-4 text-white md:p-5", className)}>
      <div className="mb-3 flex items-center justify-between text-xs font-bold tracking-wider uppercase">
        <span className="flex items-center gap-2">
          <span aria-hidden>✦</span> The cue desk
        </span>
        <span className="tnum text-rev-yellow">
          Demo / 0{index + 1}
        </span>
      </div>

      <div
        role="tabpanel"
        id={`cue-panel-${index}`}
        aria-labelledby={`cue-tab-${index}`}
        tabIndex={0}
        className="rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gel"
      >
        <div className={cn("relative h-28 overflow-hidden rounded-lg p-4 text-ink md:h-31", scene.tone)}>
          <p className="text-xs font-bold uppercase">{scene.eyebrow}</p>
          <p className="mt-2 font-display text-[2.25rem] leading-none">{scene.title}</p>
          <svg aria-hidden viewBox="0 0 120 120" className="absolute -end-2 -top-4 h-30 w-30 opacity-40" fill="none" stroke="currentColor">
            <circle cx="60" cy="60" r="58" strokeWidth="1" />
            <circle cx="60" cy="54" r="48" strokeWidth="1" />
          </svg>
        </div>

        <ul className="mt-3 space-y-1.5">
          {scene.rows.map((r) => (
            <li
              key={r.cue}
              className={cn(
                "grid min-h-10 grid-cols-[4.5rem_1fr_auto] items-center gap-2 rounded-md px-3 text-ink",
                r.active ? scene.tone : "bg-white",
              )}
            >
              <span className="tnum text-xs font-bold uppercase">{r.cue}</span>
              <span className="font-bold md:text-[1.05rem]">{r.title}</span>
              {r.status ? <span className="text-xs font-bold uppercase">{r.status}</span> : <span />}
            </li>
          ))}
        </ul>
      </div>

      <div role="tablist" aria-label="Product tour" className="mt-4 grid grid-cols-3 gap-1.5" onKeyDown={onKeyDown}>
        {scenes.map((s, i) => {
          const selected = i === index;
          return (
            <button
              key={s.tab}
              ref={(el) => {
                tabs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`cue-tab-${i}`}
              aria-selected={selected}
              aria-controls={`cue-panel-${i}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setIndex(i)}
              className={cn(
                "min-h-11 rounded-md border-[1.5px] px-2 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gel",
                selected ? cn(s.tone, "border-transparent text-ink") : "border-white/80 text-white hover:bg-white/10",
              )}
            >
              <span className="tnum me-1.5">0{i + 1}</span>
              {s.tab}
            </button>
          );
        })}
      </div>
    </div>
  );
}
