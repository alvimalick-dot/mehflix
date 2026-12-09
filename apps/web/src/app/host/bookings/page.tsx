import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, StateStrip, StatusPill, Tabs, type RunStatus } from "@/components/ui";
import { pkr } from "@/lib/cn";
import { bookings, type BookingStage } from "@/lib/mock-host-bookings";

export const metadata: Metadata = { title: "Bookings · MEHFLIX" };

const pill: Record<BookingStage, { status: RunStatus; label: string }> = {
  requested: { status: "waiting", label: "Requested" },
  accepted: { status: "quotes", label: "Accepted" },
  paid: { status: "paid", label: "Advance paid" },
  completed: { status: "booked", label: "Completed" },
};

export default function BookingsPage() {
  const upcoming = bookings.filter((b) => b.stage !== "completed");
  const past = bookings.filter((b) => b.stage === "completed");
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Overview", href: "/host" }, { label: "Bookings" }]}
        title="Bookings"
        subtitle={`${upcoming.length} upcoming · ${past.length} completed`}
      />
      <Tabs className="mb-6" items={[{ label: `Upcoming · 0${upcoming.length}` }, { label: `Completed · 0${past.length}` }]} />

      <ul className="flex flex-col gap-3">
        {bookings.map((b) => {
          const p = pill[b.stage];
          return (
            <li key={b.id}>
              <Link
                href={`/host/bookings/${b.id}`}
                className="group grid gap-3 border-[1.5px] border-ink bg-white p-4 hover:bg-paper md:grid-cols-[72px_minmax(0,1fr)_auto_170px] md:items-center md:gap-5 md:px-5"
              >
                <span className="font-bold tnum">{b.callTime}</span>
                <span>
                  <span className="block font-bold group-hover:underline">
                    {b.activity} · {b.vendor}
                  </span>
                  <span className="block text-sm text-muted tnum">
                    Booking {b.id} · {b.event} · {b.date}
                  </span>
                </span>
                <span className="text-sm tnum md:text-right md:whitespace-nowrap">
                  <span className="text-muted">Advance </span>
                  <span className="font-bold">{pkr(b.advance)}</span>
                  <span className="text-muted"> of {pkr(b.total)}</span>
                </span>
                <StatusPill status={p.status} label={p.label} className="justify-self-start md:justify-self-end" />
              </Link>
            </li>
          );
        })}
      </ul>

      <StateStrip empty="No bookings yet" error="Couldn’t load bookings" />
    </>
  );
}
