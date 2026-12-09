/**
 * Demo data for the host request → compare → pay → manage flow.
 * Mirrors the "02 / Request, compare and pay" and "03 / Manage the booking"
 * Figma boards. Amounts are whole rupees.
 */
import type { RunStatus, Tier } from "@/components/ui";
import { quotes as stageQuotes } from "@/lib/mock";

export const ADVANCE_RATE = 0.3;

export type QuoteTerm = {
  label: string;
  /** null = the revision does not state this term. */
  value: string | null;
  /** Shown when neither revision states the term. */
  hint?: string;
};

export type QuoteRevision = {
  n: number;
  price: number;
  delta?: number;
  terms: QuoteTerm[];
  /** Source excerpt, one paragraph per entry. */
  excerpt: string[];
};

export type HostQuote = {
  id: string;
  vendorSlug: string;
  vendor: string;
  tier: Tier;
  event: string;
  eventId: string;
  slot: string;
  scope: string;
  validUntil: string;
  responseTime: string;
  status: "open" | "accepted" | "declined";
  revisions: QuoteRevision[];
};

const sonicTerms = (backup: boolean, setup: boolean): QuoteTerm[] => [
  { label: "Backup microphone", value: backup ? "1 included" : null },
  { label: "Crew", value: "Audio and lighting crew" },
  { label: "Setup access", value: setup ? "08:30" : null },
  { label: "Taxes", value: null, hint: "Ask whether tax is extra" },
];

export const hostQuotes: HostQuote[] = [
  {
    id: "Q-2041",
    vendorSlug: "sonic-craft-pk",
    vendor: "Sonic Craft PK",
    tier: "verified",
    event: "Brand Futures 2027",
    eventId: "brand-futures-2027",
    slot: "Sound and lights",
    scope: "PA, lights and crew",
    validUntil: "29 January",
    responseTime: "Replies in 2 hours",
    status: "open",
    revisions: [
      {
        n: 1,
        price: 195000,
        terms: sonicTerms(true, true),
        excerpt: [
          "Equipment: PA, 2 wireless microphones, 1 backup microphone, lighting and haze.",
          "Crew: Audio and lighting crew.\nSetup access: 08:30.\nAdvance: 30% of the quote total.",
        ],
      },
      {
        n: 2,
        price: 185000,
        delta: -10000,
        terms: sonicTerms(true, true),
        excerpt: [
          "Equipment: PA, 2 wireless microphones, 1 backup microphone and lighting.",
          "Crew: Audio and lighting crew.\nSetup access: 08:30.\nAdvance: 30% of the quote total.",
        ],
      },
      {
        n: 3,
        price: 188000,
        delta: 3000,
        terms: sonicTerms(true, true),
        excerpt: [
          "Equipment: PA, 2 wireless microphones, 1 backup microphone and lighting.",
          "Crew: Audio and lighting crew.\nSetup access: 08:30.\nAdvance: 30% of the quote total.",
        ],
      },
      {
        n: 4,
        price: 180000,
        delta: -8000,
        terms: sonicTerms(false, false),
        excerpt: [
          "Equipment: PA, 2 wireless microphones and lighting.",
          "Crew: Audio and lighting crew.\nAdvance: 30% of the quote total.",
        ],
      },
    ],
  },
  {
    id: "Q-2042",
    vendorSlug: "stagecraft-lahore",
    vendor: "Stagecraft Lahore",
    tier: "verified",
    event: "Brand Futures 2027",
    eventId: "brand-futures-2027",
    slot: "Sound and lights",
    scope: "PA, truss and LEDs",
    validUntil: "31 January",
    responseTime: "Replies in 4 hours",
    status: "open",
    revisions: [
      {
        n: 1,
        price: 215000,
        terms: [
          { label: "Crew", value: "Audio, lighting and rigging crew" },
          { label: "LED panels", value: "12 × P3.9 panels" },
          { label: "Taxes", value: null, hint: "Ask whether tax is extra" },
        ],
        excerpt: ["Equipment: PA, truss and 12 LED panels.", "Crew: Audio, lighting and rigging crew.\nAdvance: 30% of the quote total."],
      },
      {
        n: 2,
        price: 205000,
        delta: -10000,
        terms: [
          { label: "Crew", value: "Audio and lighting crew" },
          { label: "LED panels", value: "8 × P3.9 panels" },
          { label: "Taxes", value: null, hint: "Ask whether tax is extra" },
        ],
        excerpt: ["Equipment: PA, truss and 8 LED panels.", "Crew: Audio and lighting crew.\nAdvance: 30% of the quote total."],
      },
      {
        n: 3,
        price: 210000,
        delta: 5000,
        terms: [
          { label: "Crew", value: "Audio and lighting crew" },
          { label: "LED panels", value: "10 × P3.9 panels" },
          { label: "Taxes", value: null, hint: "Ask whether tax is extra" },
        ],
        excerpt: ["Equipment: PA, truss and 10 LED panels.", "Crew: Audio and lighting crew.\nAdvance: 30% of the quote total."],
      },
    ],
  },
  {
    id: "Q-2043",
    vendorSlug: "the-stage-house",
    vendor: "The Stage House",
    tier: "listed",
    event: "Brand Futures 2027",
    eventId: "brand-futures-2027",
    slot: "Sound and lights",
    scope: "PA and crew",
    validUntil: "28 January",
    responseTime: "Replies in 1 day",
    status: "open",
    revisions: [
      {
        n: 1,
        price: 170000,
        terms: [
          { label: "Speakers", value: "Two speakers" },
          { label: "Crew", value: "2-person audio crew" },
          { label: "Setup access", value: "09:00" },
        ],
        excerpt: ["Equipment: PA, two speakers and 2 wireless microphones.", "Crew: 2-person audio crew.\nSetup access: 09:00.\nAdvance: 30% of the quote total."],
      },
      {
        n: 2,
        price: 165000,
        delta: -5000,
        terms: [
          { label: "Speakers", value: "Two speakers" },
          { label: "Crew", value: "2-person audio crew" },
          { label: "Setup access", value: "09:00" },
        ],
        excerpt: ["Equipment: PA, two speakers and 2 wireless microphones.", "Crew: 2-person audio crew.\nSetup access: 09:00.\nAdvance: 30% of the quote total."],
      },
    ],
  },
  // Stage-and-truss quotes from the shared mock, adapted to the same shape.
  ...stageQuotes.map<HostQuote>((q) => ({
    id: q.id,
    vendorSlug: q.vendorSlug,
    vendor: q.vendor,
    tier: q.tier,
    event: "Brand Futures 2027",
    eventId: "brand-futures-2027",
    slot: q.slot,
    scope: q.scope,
    validUntil: q.validUntil,
    responseTime: q.responseTime,
    status: "open",
    revisions: q.revisions.map((r) => ({
      ...r,
      terms: q.includes.map((inc, i) => ({ label: `Item ${i + 1}`, value: inc })),
      excerpt: [`Includes: ${q.includes.join(", ")}.`, "Advance: 30% of the quote total."],
    })),
  })),
];

export const quoteById = (id: string) => hostQuotes.find((q) => q.id === id);
export const latestRevision = (q: HostQuote) => q.revisions[q.revisions.length - 1]!;

/** A request groups the quotes several vendors sent for one vendor slot. */
export type QuoteRequest = {
  id: string;
  event: string;
  eventId: string;
  slot: string;
  category: string;
  sent: string;
  invited: string[];
  quoteIds: string[];
  status: RunStatus;
  statusLabel?: string;
};

export const quoteRequests: QuoteRequest[] = [
  {
    id: "R-311",
    event: "Brand Futures 2027",
    eventId: "brand-futures-2027",
    slot: "Sound check · 09:00",
    category: "Sound & lights",
    sent: "12 January",
    invited: ["Sonic Craft PK", "Stagecraft Lahore", "The Stage House"],
    quoteIds: ["Q-2041", "Q-2042", "Q-2043"],
    status: "quotes",
    statusLabel: "3 quotes in",
  },
  {
    id: "R-308",
    event: "Brand Futures 2027",
    eventId: "brand-futures-2027",
    slot: "Load-in · 06:00",
    category: "Stage & decor",
    sent: "10 January",
    invited: ["Islamabad Stageworks", "Stagecraft Lahore", "The Stage House"],
    quoteIds: ["Q-1182", "Q-1190", "Q-1203"],
    status: "quotes",
    statusLabel: "3 quotes in",
  },
  {
    id: "R-302",
    event: "Brand Futures 2027",
    eventId: "brand-futures-2027",
    slot: "Doors open · 13:00",
    category: "Catering",
    sent: "9 January",
    invited: ["Spice Route Catering"],
    quoteIds: [],
    status: "waiting",
  },
  {
    id: "R-297",
    event: "Lahore Live",
    eventId: "lahore-live",
    slot: "Line check · 14:00",
    category: "Sound & lights",
    sent: "4 January",
    invited: ["Sonic Craft PK", "Stagecraft Lahore"],
    quoteIds: [],
    status: "expired",
    statusLabel: "Request expired",
  },
];

export const requestById = (id: string) => quoteRequests.find((r) => r.id === id);

/* ------------------------------------------------------------------ */
/* Bookings                                                            */
/* ------------------------------------------------------------------ */

export type BookingStage = "requested" | "accepted" | "paid" | "completed";

export type Booking = {
  id: string;
  quoteId: string;
  vendor: string;
  vendorSlug: string;
  vendorPhone: string;
  event: string;
  eventId: string;
  activity: string;
  callTime: string;
  date: string;
  city: string;
  total: number;
  advance: number;
  stage: BookingStage;
  /** API status label when it differs from the stage (e.g. "Cancelled"). */
  statusLabel?: string;
  /** Cancelled, declined or expired: no further steps. */
  closed?: boolean;
};

export const bookings: Booking[] = [
  {
    id: "MF-204",
    quoteId: "Q-2041",
    vendor: "Sonic Craft PK",
    vendorSlug: "sonic-craft-pk",
    vendorPhone: "+92 321 555 0182",
    event: "Brand Futures 2027",
    eventId: "brand-futures-2027",
    activity: "Sound check",
    callTime: "09:00",
    date: "18 February 2027",
    city: "Islamabad",
    total: 180000,
    advance: 54000,
    stage: "paid",
  },
  {
    id: "MF-198",
    quoteId: "Q-1182",
    vendor: "The Grand Atrium",
    vendorSlug: "the-grand-atrium",
    vendorPhone: "+92 51 555 0110",
    event: "Brand Futures 2027",
    eventId: "brand-futures-2027",
    activity: "Venue hire",
    callTime: "06:00",
    date: "18 February 2027",
    city: "Islamabad",
    total: 450000,
    advance: 135000,
    stage: "paid",
  },
  {
    id: "MF-176",
    quoteId: "Q-1190",
    vendor: "Stagecraft Lahore",
    vendorSlug: "stagecraft-lahore",
    vendorPhone: "+92 42 555 0144",
    event: "Winter Showcase 2026",
    eventId: "winter-showcase-2026",
    activity: "Stage build",
    callTime: "07:00",
    date: "12 December 2026",
    city: "Lahore",
    total: 260000,
    advance: 78000,
    stage: "completed",
  },
];

export const bookingById = (id: string) => bookings.find((b) => b.id.toLowerCase() === id.toLowerCase());

export const bookingStages: { key: BookingStage; label: string }[] = [
  { key: "requested", label: "Requested" },
  { key: "accepted", label: "Accepted" },
  { key: "paid", label: "Advance paid" },
  { key: "completed", label: "Completed" },
];

/* ------------------------------------------------------------------ */
/* Inbox, notifications, company                                       */
/* ------------------------------------------------------------------ */

export type Thread = {
  id: string;
  from: string;
  preview: string;
  when: string;
  unread?: boolean;
  messages: { from: "host" | "vendor" | "system"; text: string; when: string }[];
};

export const threads: Thread[] = [
  {
    id: "sonic-craft-pk",
    from: "Sonic Craft PK",
    preview: "New quote received",
    when: "12 min ago",
    unread: true,
    messages: [
      { from: "host", text: "Can you confirm a backup microphone for the keynote?", when: "Yesterday, 16:10" },
      { from: "vendor", text: "Revision 4 is up. We dropped the backup mic to bring the total to PKR 180,000. Happy to add it back.", when: "Today, 10:42" },
      { from: "system", text: "New quote received: Revision 4, PKR 180,000.", when: "Today, 10:42" },
    ],
  },
  {
    id: "mehflix",
    from: "MEHFLIX",
    preview: "Your advance has been received",
    when: "1 hr ago",
    messages: [{ from: "system", text: "Your advance of PKR 54,000 for booking MF-204 has been received and is protected until completion.", when: "Today, 09:55" }],
  },
  {
    id: "the-grand-atrium",
    from: "The Grand Atrium",
    preview: "Thanks for sharing the date.",
    when: "Yesterday",
    messages: [
      { from: "host", text: "We're holding 18 February for Brand Futures 2027. 220 guests.", when: "Mon, 14:02" },
      { from: "vendor", text: "Thanks for sharing the date.", when: "Mon, 15:30" },
    ],
  },
];

export type Notice = {
  id: string;
  kind: "quote" | "booking" | "payment" | "team" | "message" | "event";
  title: string;
  body: string;
  when: string;
  href: string;
  unread?: boolean;
};

export const notices: Notice[] = [
  { id: "n1", kind: "quote", title: "New quote revision", body: "Sonic Craft PK sent Revision 4 · PKR 180,000", when: "12 min ago", href: "/host/quotes/Q-2041", unread: true },
  { id: "n2", kind: "payment", title: "Advance received", body: "PKR 54,000 for booking MF-204 is protected", when: "1 hr ago", href: "/host/bookings/MF-204", unread: true },
  { id: "n3", kind: "quote", title: "Quote received", body: "The Stage House replied for Sound check · 09:00", when: "Yesterday", href: "/host/quotes/compare" },
  { id: "n4", kind: "booking", title: "Booking confirmed", body: "The Grand Atrium · MF-198", when: "3 days ago", href: "/host/bookings/MF-198" },
  { id: "n5", kind: "team", title: "Team member joined", body: "Faraz Malik joined as Planner", when: "Last week", href: "/host/company" },
];

export const company = {
  name: "Brand Futures Studio",
  city: "Islamabad",
  ntn: "7134682-4",
  address: "Office 4, Blue Area, Islamabad",
  team: [
    { name: "Hira Ahmed", role: "Owner", email: "hira@brandfutures.pk" },
    { name: "Faraz Malik", role: "Planner", email: "faraz@brandfutures.pk" },
  ],
  savedVendors: ["the-grand-atrium", "sonic-craft-pk"],
};

const words = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
export const countWord = (n: number) => words[n] ?? String(n);
