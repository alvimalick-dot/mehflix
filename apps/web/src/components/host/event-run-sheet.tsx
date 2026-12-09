import Link from "next/link";
import { Display, StatusPill } from "@/components/ui";
import type { RunLine } from "@/components/ui/production";
import { lineAction } from "@/lib/mock-host";

/**
 * Event dashboard run sheet: ink title bar, call times, status and a
 * row action. Table on desktop, stacked lines under 640 px.
 */
export function EventRunSheet({
  eventId,
  title,
  dayLabel,
  lines,
}: {
  eventId: string;
  title: string;
  dayLabel: string;
  lines: RunLine[];
}) {
  const lineHref = (i: number) => `/host/events/${eventId}/lines/${i + 1}`;
  return (
    <section aria-labelledby="run-sheet-title" className="border-[1.5px] border-ink bg-white">
      {/* Desktop */}
      <div className="hidden sm:block">
        <div className="bg-ink px-4 py-3.5 text-white">
          <Display as="h2" className="text-[1.75rem] leading-tight text-white">
            <span id="run-sheet-title">{title}</span>
          </Display>
          <p className="mt-0.5 tnum text-white/90">{dayLabel} · Call times</p>
        </div>
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b-[1.5px] border-ink text-sm text-muted">
              <th scope="col" className="w-28 px-4 py-2.5 font-bold">
                Call time
              </th>
              <th scope="col" className="px-3 py-2.5 font-bold">
                Activity
              </th>
              <th scope="col" className="px-3 py-2.5 font-bold">
                Vendor slot
              </th>
              <th scope="col" className="px-3 py-2.5 font-bold">
                Status
              </th>
              <th scope="col" className="px-4 py-2.5">
                <span className="sr-only">Next step</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => {
              const fallback = lineAction(l.status, eventId, i + 1);
              // API lines carry their own target (the booking or quote request); demo lines use the defaults.
              const action = l.href
                ? { label: l.href.startsWith("/host/bookings/") ? "View booking" : fallback.label, href: l.href }
                : fallback;
              return (
                <tr key={i} className="border-b-[1.5px] border-ink last:border-b-[3px]">
                  <td className="px-4 py-3 font-bold tnum">{l.time}</td>
                  <td className="px-3 py-3 font-bold">
                    <Link href={lineHref(i)} className="hover:underline" aria-label={`${l.activity} at ${l.time}, line details`}>
                      {l.activity}
                    </Link>
                  </td>
                  <td className="px-3 py-3">{l.slot}</td>
                  <td className="px-3 py-2.5">
                    <Link href={lineHref(i)} className="inline-block rounded-full" aria-label={`${l.statusLabel ?? ""} ${l.activity} line details`.trim()}>
                      <StatusPill status={l.status} label={l.statusLabel} className="w-48" />
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={action.href}
                      className="inline-flex min-h-11 items-center gap-2 font-bold whitespace-nowrap text-gel hover:underline"
                    >
                      {action.label} <span aria-hidden>→</span>
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile */}
      <div className="sm:hidden">
        <h2 className="bg-ink px-3 py-3 font-bold text-white tnum">
          Run sheet <span aria-hidden>/</span> {dayLabel}
        </h2>
        <ul>
          {lines.map((l, i) => (
            <li key={i} className="border-b-[1.5px] border-ink last:border-b-0">
              <Link href={lineHref(i)} className="flex min-h-14 items-center gap-3 px-3 py-2.5">
                <span className="w-12 shrink-0 font-bold tnum">{l.time}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{l.activity}</span>
                  <span className="block text-sm text-muted">{l.slot}</span>
                </span>
                <StatusPill status={l.status} label={l.statusLabel} className="min-h-7 px-3 text-xs" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
