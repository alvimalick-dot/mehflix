/**
 * Host-workspace demo data (planning and managing events).
 * Extends `hostEvents` from mock.ts with per-line vendor detail,
 * drafts, past events, budget, shortlist and team.
 */
import type { RunStatus } from "@/components/ui";
import { hostEvents, type HostEvent } from "./mock";

export type LineVendor = { name: string; detail: string };

export type EventExtras = {
  dateLabel: string;
  dayLabel: string;
  spent: number;
  budgetCap: number;
  shortlist: string[];
  team: { name: string; role: string }[];
  /** Vendors per run-sheet line, indexed like `lines`. */
  lineVendors: LineVendor[][];
};

export const eventExtras: Record<string, EventExtras> = {
  "brand-futures-2027": {
    dateLabel: "18–19 February 2027",
    dayLabel: "18 February",
    spent: 630000,
    budgetCap: 750000,
    shortlist: ["The Grand Atrium", "Sonic Craft PK"],
    team: [
      { name: "Hira Ahmed", role: "Owner" },
      { name: "Faraz Malik", role: "Planner" },
    ],
    lineVendors: [
      [
        { name: "Islamabad Stageworks", detail: "PKR 432,000 · Revision 4" },
        { name: "Capital Truss Co.", detail: "PKR 450,000 · Revision 2" },
        { name: "Twin City Stages", detail: "PKR 465,000 · Revision 1" },
      ],
      [
        { name: "Sonic Craft PK", detail: "Confirmed vendor" },
        { name: "Call time", detail: "09:00 · Sound check" },
      ],
      [
        { name: "Copper Spoon Co.", detail: "Quote requested" },
        { name: "Capital Kitchen", detail: "Quote requested" },
      ],
      [
        { name: "Pixel Screens", detail: "PKR 210,000 · Revision 1" },
        { name: "Margalla AV", detail: "PKR 228,000 · Revision 2" },
      ],
      [],
    ],
  },
  "lahore-live": {
    dateLabel: "23 February 2027",
    dayLabel: "23 February",
    spent: 1850000,
    budgetCap: 5200000,
    shortlist: ["Stagecraft Lahore", "Sonic Craft PK"],
    team: [{ name: "Hira Ahmed", role: "Owner" }],
    lineVendors: [
      [
        { name: "Stagecraft Lahore", detail: "Quote requested" },
        { name: "The Stage House", detail: "Quote requested" },
      ],
      [
        { name: "Sonic Craft PK", detail: "PKR 180,000 · Revision 2" },
        { name: "The Stage House", detail: "PKR 165,000 · Revision 1" },
        { name: "Stagecraft Lahore", detail: "PKR 210,000 · Revision 1" },
        { name: "Lahore Sound Co.", detail: "PKR 172,000 · Revision 1" },
      ],
      [],
      [],
    ],
  },
};

export const extrasFor = (e: HostEvent): EventExtras =>
  eventExtras[e.id] ?? {
    dateLabel: e.dates,
    dayLabel: e.dates,
    spent: 0,
    budgetCap: e.budget,
    shortlist: [],
    team: [{ name: "Hira Ahmed", role: "Owner" }],
    lineVendors: e.lines.map(() => []),
  };

export type EventSummary = { id: string; name: string; meta: string; href: string };

export const upcomingEvents: EventSummary[] = hostEvents.map((e) => ({
  id: e.id,
  name: e.name,
  meta: `${e.city} · ${e.dates} · ${e.guests} guests · ${e.stage}`,
  href: `/host/events/${e.id}`,
}));

export const draftEvents: EventSummary[] = [
  {
    id: "spring-offsite",
    name: "Spring offsite",
    meta: "Karachi · Date not set · 60 guests · Draft",
    href: "/host/events/new?step=3",
  },
];

export const pastEvents: EventSummary[] = [
  {
    id: "year-end-gala-2026",
    name: "Year-end gala 2026",
    meta: "Islamabad · 12 Dec 2026 · 300 guests · Completed",
    href: "/host/events/brand-futures-2027",
  },
  {
    id: "campus-fest-2026",
    name: "Campus fest 2026",
    meta: "Lahore · 4 Nov 2026 · 1,200 guests · Completed",
    href: "/host/events/lahore-live",
  },
  {
    id: "product-preview",
    name: "Product preview",
    meta: "Islamabad · 9 Sep 2026 · 90 guests · Completed",
    href: "/host/events/brand-futures-2027",
  },
];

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

/** Row action shown at the end of each run-sheet line. */
export function lineAction(status: RunStatus, eventId: string, lineNo: number): { label: string; href: string } {
  switch (status) {
    case "quotes":
      return { label: "Review quotes", href: "/host/quotes/compare" };
    case "booked":
    case "paid":
      return { label: "View booking", href: "/host/bookings/MF-204" };
    case "waiting":
      return { label: "View requests", href: `/host/events/${eventId}/lines/${lineNo}` };
    default:
      return { label: "Find vendors", href: "/search" };
  }
}

export const wizardTypes = [
  { value: "corporate", title: "Corporate / brand", description: "Launches, conferences and company events" },
  { value: "concert", title: "Concert", description: "Live shows and music festivals" },
  { value: "birthday", title: "Birthday / university", description: "Celebrations and campus events" },
  { value: "wedding", title: "Wedding", description: "Ceremonies and receptions" },
];

export const cities = ["Islamabad", "Lahore", "Karachi", "Rawalpindi", "Faisalabad", "Peshawar", "Multan"];

export const vendorSlots = [
  "Stage and truss",
  "Sound and lights",
  "Catering",
  "AV and screens",
  "Venue",
  "Artists",
  "Security",
  "Photography",
  "Decor",
];
