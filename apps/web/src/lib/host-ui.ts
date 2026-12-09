/** Labels and small helpers for the host workspace screens (no data). */
import type { RunStatus } from "@/components/ui";
import type { BookingStage, HostQuote } from "@/lib/types/host";

export const latestRevision = (q: HostQuote) => q.revisions[q.revisions.length - 1]!;

export const bookingStages: { key: BookingStage; label: string }[] = [
  { key: "requested", label: "Requested" },
  { key: "accepted", label: "Accepted" },
  { key: "paid", label: "Advance paid" },
  { key: "completed", label: "Completed" },
];

const words = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
export const countWord = (n: number) => words[n] ?? String(n);

/** Colour band used at the top of the line-detail panel (always paired with text). */
export const statusBand: Record<RunStatus, string> = {
  quotes: "bg-rev-blue",
  booked: "bg-paper",
  waiting: "bg-rev-yellow",
  add: "bg-white",
  draft: "bg-white",
  declined: "bg-rev-pink",
  expired: "bg-line",
  paid: "bg-ink text-white",
};

export const statusText: Record<RunStatus, string> = {
  quotes: "Quotes in",
  booked: "Booked",
  waiting: "Waiting for quotes",
  add: "Add a vendor",
  draft: "Draft",
  declined: "Declined",
  expired: "Expired",
  paid: "Advance paid",
};

/** Default row action for a run-sheet line without its own target. */
export function lineAction(status: RunStatus, eventId: string, lineNo: number): { label: string; href: string } {
  switch (status) {
    case "quotes":
      return { label: "Review quotes", href: "/host/quotes" };
    case "booked":
    case "paid":
      return { label: "View booking", href: "/host/bookings" };
    case "waiting":
      return { label: "View requests", href: `/host/events/${eventId}/lines/${lineNo}` };
    default:
      return { label: "Find vendors", href: "/search" };
  }
}
