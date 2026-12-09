"use client";

import { useState } from "react";
import { BoxField, Button, Card, PageHeader } from "@/components/ui";
import { Field, Input, Select } from "@/components/ui";
import { cn } from "@/lib/cn";
import { calendarMonth } from "@/lib/mock-partner";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const BASE = { year: 2027, month: 1 }; // February 2027 (0-based month)

type Block = { from: number; to: number; reason: string; monthKey: string };

const keyOf = (y: number, m: number) => `${y}-${m}`;

/** Month availability grid with booked / blocked days and a block-range form. */
export function Availability() {
  const [offset, setOffset] = useState(0);
  const [blocks, setBlocks] = useState<Block[]>([
    { from: 25, to: 25, reason: "Maintenance", monthKey: keyOf(BASE.year, BASE.month) },
  ]);
  const [formOpen, setFormOpen] = useState(false);
  const [from, setFrom] = useState(10);
  const [to, setTo] = useState(11);
  const [reason, setReason] = useState("Equipment maintenance");
  const [notice, setNotice] = useState<string | null>(null);

  const first = new Date(BASE.year, BASE.month + offset, 1);
  const y = first.getFullYear();
  const m = first.getMonth();
  const mk = keyOf(y, m);
  const days = new Date(y, m + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7; // Monday-first
  const label = first.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const monthName = first.toLocaleDateString("en-GB", { month: "long" });

  const booked = new Set(mk === keyOf(BASE.year, BASE.month) ? calendarMonth.booked : []);
  const blocked = new Set<number>();
  blocks.filter((b) => b.monthKey === mk).forEach((b) => {
    for (let d = b.from; d <= b.to; d++) blocked.add(d);
  });

  function addBlock(e: React.FormEvent) {
    e.preventDefault();
    const a = Math.min(from, to);
    const b = Math.max(from, to);
    const clash = Array.from({ length: b - a + 1 }, (_, i) => a + i).some((d) => booked.has(d));
    if (clash) {
      setNotice("That range includes a booked date. Choose dates without bookings.");
      return;
    }
    setBlocks((bs) => [...bs, { from: a, to: b, reason: reason || "Unavailable", monthKey: mk }]);
    setNotice(`Blocked ${a === b ? a : `${a}–${b}`} ${monthName}.`);
    setFormOpen(false);
  }

  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);

  const monthBlocks = blocks.filter((b) => b.monthKey === mk);

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Calendar" }, { label: "Partner" }]}
        title="Availability"
        subtitle="Manage booked dates and block unavailable ranges."
        actions={
          <div className="hidden sm:block">
            <Button className="w-52" aria-expanded={formOpen} aria-controls="block-form" onClick={() => setFormOpen((o) => !o)}>
              Block date range
            </Button>
          </div>
        }
      />

      <p role="status" aria-live="polite" className="-mt-4 mb-4 min-h-6 text-sm font-bold">
        {notice}
      </p>

      {formOpen && (
        <form id="block-form" onSubmit={addBlock} className="mb-5 grid gap-4 border-[1.5px] border-ink bg-white p-4 sm:grid-cols-[8rem_8rem_1fr_auto] sm:items-end">
          <Field label="From" htmlFor="block-from">
            <Select id="block-from" value={from} onChange={(e) => setFrom(Number(e.target.value))}>
              {Array.from({ length: days }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1} {monthName.slice(0, 3)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="To" htmlFor="block-to">
            <Select id="block-to" value={to} onChange={(e) => setTo(Number(e.target.value))}>
              {Array.from({ length: days }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1} {monthName.slice(0, 3)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Reason" htmlFor="block-reason">
            <Input id="block-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <div className="flex gap-3">
            <Button type="submit">Block dates</Button>
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[2.3fr_1fr]">
        <section className="border border-line bg-white p-3 sm:p-4 md:p-5" aria-label={`${label} availability`}>
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-xl md:text-[1.6rem]">{label}</h2>
            <div className="flex items-stretch border border-line">
              <button type="button" onClick={() => setOffset((o) => o - 1)} className="min-h-11 min-w-11 font-bold hover:bg-paper" aria-label="Previous month">
                <span aria-hidden>‹</span>
              </button>
              <button type="button" onClick={() => setOffset(0)} className="hidden min-h-11 px-3 text-sm font-bold hover:bg-paper sm:block">
                Today
              </button>
              <button type="button" onClick={() => setOffset((o) => o + 1)} className="min-h-11 min-w-11 font-bold hover:bg-paper" aria-label="Next month">
                <span aria-hidden>›</span>
              </button>
            </div>
          </div>

          <table className="mt-4 w-full table-fixed border-separate border-spacing-1 sm:border-spacing-[3px]">
            <caption className="sr-only">{label}: booked and blocked dates</caption>
            <thead>
              <tr>
                {WEEKDAYS.map((d) => (
                  <th key={d} scope="col" className="pb-2 text-center text-xs font-bold text-muted sm:pl-1.5 sm:text-left">
                    <abbr title={d} className="no-underline">
                      <span className="sm:hidden">{d[0]}</span>
                      <span className="hidden uppercase sm:inline">{d}</span>
                    </abbr>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: cells.length / 7 }, (_, r) => (
                <tr key={r}>
                  {cells.slice(r * 7, r * 7 + 7).map((d, i) => {
                    const state = d && booked.has(d) ? "Booked" : d && blocked.has(d) ? "Blocked" : null;
                    return (
                      <td
                        key={i}
                        className={cn(
                          "h-11 align-top text-sm font-bold tnum max-sm:text-center max-sm:align-middle sm:h-24 sm:border sm:p-2",
                          !d && "sm:border-transparent",
                          d && !state && "sm:border-line",
                          state === "Booked" && "bg-rev-blue sm:border-rev-blue",
                          state === "Blocked" && "bg-line sm:border-line",
                        )}
                      >
                        {d && (
                          <>
                            {d}
                            {state && (
                              <span className="block text-xs max-sm:sr-only sm:mt-5">
                                <span className="sm:hidden">, </span>
                                {state}
                              </span>
                            )}
                          </>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <Card title="Calendar legend" className="max-sm:border-0 max-sm:bg-transparent max-sm:[&>div:first-child]:hidden" bodyClassName="max-sm:p-0">
          <div className="mb-3 flex gap-2 sm:hidden" aria-hidden>
            <span className="flex min-h-7 flex-1 items-center justify-center bg-rev-blue text-xs font-bold">Booked</span>
            <span className="flex min-h-7 flex-1 items-center justify-center border border-line bg-white text-xs font-bold">Blocked</span>
          </div>
          <div className="flex flex-col gap-3">
            <BoxField label="Booked · Blue tint" className="hidden sm:block">
              {booked.size ? calendarMonth.bookedNote : "No bookings this month"}
            </BoxField>
            {monthBlocks.length === 0 ? (
              <BoxField label="Blocked · Neutral tint">No blocked dates this month</BoxField>
            ) : (
              monthBlocks.map((b) => (
                <BoxField key={`${b.from}-${b.to}`} label="Blocked range">
                  <span className="flex items-center justify-between gap-3">
                    <span>
                      {b.from === b.to ? b.from : `${b.from}–${b.to}`} {monthName} · {b.reason}
                    </span>
                    <button
                      type="button"
                      className="min-h-11 text-sm font-bold hover:underline"
                      onClick={() => {
                        setBlocks((bs) => bs.filter((x) => x !== b));
                        setNotice(`Unblocked ${b.from === b.to ? b.from : `${b.from}–${b.to}`} ${monthName}.`);
                      }}
                    >
                      Unblock
                    </button>
                  </span>
                </BoxField>
              ))
            )}
            <BoxField label="Available" className="hidden sm:block">
              Unmarked dates
            </BoxField>
          </div>
        </Card>
      </div>

      <div className="sticky bottom-20 mt-8 border-t border-line bg-white p-4 sm:hidden">
        <Button className="w-full" aria-expanded={formOpen} aria-controls="block-form" onClick={() => { setFormOpen(true); window.scrollTo({ top: 0 }); }}>
          Block date range
        </Button>
      </div>
    </>
  );
}
