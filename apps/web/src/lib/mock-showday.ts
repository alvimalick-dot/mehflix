/**
 * Show-day, vendor call sheet and printable call sheet demo data.
 * Mirrors the Figma "Show-day", "Vendor call sheets" and "Printable call sheets" boards.
 */

/* ------------------------------------------------------------------ */
/* Show-day                                                            */
/* ------------------------------------------------------------------ */

export type CueStatus = "in-progress" | "on-site" | "next" | "at-risk" | "delayed" | "complete";

export type Cue = {
  time: string;
  activity: string;
  lead: string;
  status: CueStatus;
  /** Brief status highlight after a run-sheet change. */
  changed?: boolean;
};

export type NowNext = { label: string; time: string; title: string; note: string };

export type ShowDayState = {
  key: ShowDayKey;
  /** Short label for the state switcher. */
  name: string;
  now: NowNext;
  next: NowNext;
  cues: Cue[];
  risk: { title: string; body: string; owner: string };
  footer: string;
  actions: { label: string; href: string; variant: "primary" | "secondary"; check?: boolean }[];
};

export type ShowDayKey = "live" | "crew-on-site" | "review-delay" | "updated" | "acknowledged" | "complete";

export const showDayOrder: ShowDayKey[] = ["live", "crew-on-site", "review-delay", "updated", "acknowledged", "complete"];

const owner = "Owner: Hira Ahmed · Venue lead";
const keynoteRisk = {
  title: "At risk · Keynote",
  body: "Keep at least 15 minutes between sound check and the keynote.",
  owner,
};
const bufferRisk = {
  title: "At risk · 10-minute buffer",
  body: "Keynote remains at 10:00. Ask the venue lead to confirm turnaround.",
  owner,
};

const baseCues = (load: CueStatus, sound: CueStatus, soundTime = "09:00"): Cue[] => [
  { time: "06:00", activity: "Load-in", lead: "Stage lead · Adeel", status: load },
  { time: soundTime, activity: "Sound check", lead: "Audio lead · Ali", status: sound },
  { time: "10:00", activity: "Keynote", lead: "Venue lead · Hira", status: "at-risk" },
];

/** `href` values are relative to /host/events/[id]; `{base}` is replaced at render time. */
export const showDayStates: Record<Exclude<ShowDayKey, "review-delay">, ShowDayState> = {
  live: {
    key: "live",
    name: "Live",
    now: { label: "Now", time: "08:40", title: "Load-in", note: "Stage crew" },
    next: { label: "Next", time: "09:00", title: "Sound check", note: "Sonic Craft PK" },
    cues: baseCues("in-progress", "next"),
    risk: keynoteRisk,
    footer: "Run sheet revision 2 · Updated 08:40 PKT",
    actions: [
      { label: "Report delay", href: "{base}/show-day?state=review-delay", variant: "primary" },
      { label: "Mark crew on site", href: "{base}/show-day?state=crew-on-site", variant: "secondary" },
    ],
  },
  "crew-on-site": {
    key: "crew-on-site",
    name: "Crew on site",
    now: { label: "Now", time: "08:40", title: "Load-in", note: "Crew on site" },
    next: { label: "Next", time: "09:00", title: "Sound check", note: "Sonic Craft PK" },
    cues: baseCues("on-site", "next").map((c, i) => (i === 0 ? { ...c, changed: true } : c)),
    risk: keynoteRisk,
    footer: "Run sheet revision 2 · Updated 08:40 PKT",
    actions: [
      { label: "Report delay", href: "{base}/show-day?state=review-delay", variant: "primary" },
      { label: "Crew on site", href: "{base}/show-day?state=live", variant: "secondary", check: true },
    ],
  },
  updated: {
    key: "updated",
    name: "Updated",
    now: { label: "Now", time: "08:40", title: "Load-in", note: "Delay recorded" },
    next: { label: "Next", time: "09:20", title: "Sound check", note: "Sonic Craft PK" },
    cues: baseCues("delayed", "next", "09:20").map((c, i) => (i < 2 ? { ...c, changed: true } : c)),
    risk: bufferRisk,
    footer: "Run sheet revision 3 · Updated 08:42 PKT",
    actions: [{ label: "Review vendor update", href: "{base}/call-sheets?rev=3", variant: "primary" }],
  },
  acknowledged: {
    key: "acknowledged",
    name: "Vendor acknowledged",
    now: { label: "Now", time: "09:20", title: "Sound check", note: "Sonic Craft PK" },
    next: { label: "Next", time: "10:00", title: "Keynote", note: "Venue team" },
    cues: baseCues("complete", "in-progress", "09:20"),
    risk: bufferRisk,
    footer: "Run sheet revision 3 acknowledged · 08:45 PKT",
    actions: [{ label: "Confirm sound check", href: "{base}/show-day?state=complete", variant: "primary" }],
  },
  complete: {
    key: "complete",
    name: "Sound check complete",
    now: { label: "Now", time: "09:50", title: "Sound check", note: "Complete" },
    next: { label: "Next", time: "10:00", title: "Keynote", note: "Venue team" },
    cues: baseCues("complete", "complete", "09:20").map((c, i) => (i === 1 ? { ...c, changed: true } : c)),
    risk: {
      title: "At risk · 10-minute buffer",
      body: "Sound check ended at 09:50. Hira has 10 minutes to turn the stage around.",
      owner,
    },
    footer: "Run sheet revision 3 acknowledged · 08:45 PKT",
    actions: [{ label: "Back to run sheet", href: "{base}", variant: "secondary" }],
  },
};

export const delayReview = {
  subtitle: "Brand Futures 2027 · Stage and audio",
  proposal: { eyebrow: "Proposed change · Load-in running late", cue: "Sound check", from: "09:00", to: "09:20", delta: "+20 minutes" },
  impacts: [
    { title: "Sound check ends", from: "09:30", to: "09:50", owner: "Audio lead · Ali Raza" },
    { title: "Keynote stays at 10:00", warning: "10 minutes’ buffer · Target: 15 minutes", owner: "Venue lead · Hira Ahmed" },
  ],
  note: "This updates the run sheet only. Review and share a separate vendor update afterwards.",
};

export const cueStatusLabel: Record<CueStatus, string> = {
  "in-progress": "In progress",
  "on-site": "On site",
  next: "Next",
  "at-risk": "At risk",
  delayed: "Delayed",
  complete: "Complete",
};

/* ------------------------------------------------------------------ */
/* Vendor call sheets                                                  */
/* ------------------------------------------------------------------ */

export type CallSheetRevision = {
  n: number;
  callTime: string;
  updated: string;
  /** Subtitle under the page title on the host's call sheet. */
  change?: string;
  whatsapp: string[];
  acknowledgedAt?: string;
};

export type CallSheet = {
  id: string;
  eventId: string;
  event: string;
  bookingId: string;
  vendor: string;
  vendorSlug: string;
  slot: string;
  cue: string;
  venue: string;
  contact: string;
  requirements: string;
  revisions: CallSheetRevision[];
};

export const callSheets: CallSheet[] = [
  {
    id: "MF-204",
    eventId: "brand-futures-2027",
    event: "Brand Futures 2027",
    bookingId: "MF-204",
    vendor: "Sonic Craft PK",
    vendorSlug: "sonic-craft-pk",
    slot: "Sound and lights",
    cue: "Sound check",
    venue: "The Grand Atrium, Islamabad · Service gate",
    contact: "Hira Ahmed · Venue lead · MEHFLIX messages",
    requirements: "PA, two wireless microphones, lighting and crew",
    revisions: [
      {
        n: 2,
        callTime: "09:00",
        updated: "18 February · 08:40 PKT",
        whatsapp: [
          "Brand Futures 2027 · Revision 2",
          "Sound check: 09:00 PKT on 18 February.",
          "Enter via the service gate at The Grand Atrium, Islamabad. Onsite: Hira Ahmed.",
          "Your call sheet has setup details and requirements.",
        ],
      },
      {
        n: 3,
        callTime: "09:20",
        updated: "18 February · 08:42 PKT",
        change: "Sound check moved to 09:20 PKT",
        acknowledgedAt: "18 February · 08:45 PKT",
        whatsapp: [
          "Brand Futures 2027 · Revision 3",
          "Sound check moved from 09:00 to 09:20 PKT on 18 February.",
          "Enter via the service gate at The Grand Atrium, Islamabad. Onsite: Hira Ahmed.",
          "Please acknowledge Revision 3.",
        ],
      },
    ],
  },
  {
    id: "MF-211",
    eventId: "brand-futures-2027",
    event: "Brand Futures 2027",
    bookingId: "MF-211",
    vendor: "Islamabad Stageworks",
    vendorSlug: "islamabad-stageworks",
    slot: "Stage and truss",
    cue: "Load-in",
    venue: "The Grand Atrium, Islamabad · Loading bay",
    contact: "Adeel Khan · Stage lead · MEHFLIX messages",
    requirements: "40 × 24 ft stage deck, LED wall, ground-support truss and 6-person crew",
    revisions: [
      {
        n: 1,
        callTime: "06:00",
        updated: "16 February · 17:10 PKT",
        whatsapp: [
          "Brand Futures 2027 · Revision 1",
          "Load-in: 06:00 PKT on 18 February.",
          "Enter via the loading bay at The Grand Atrium, Islamabad. Onsite: Adeel Khan.",
          "Your call sheet has setup details and requirements.",
        ],
      },
    ],
  },
  {
    id: "MF-219",
    eventId: "brand-futures-2027",
    event: "Brand Futures 2027",
    bookingId: "MF-219",
    vendor: "Spice Route Catering",
    vendorSlug: "spice-route-catering",
    slot: "Catering",
    cue: "Doors open",
    venue: "The Grand Atrium, Islamabad · Kitchen entrance",
    contact: "Hira Ahmed · Venue lead · MEHFLIX messages",
    requirements: "Lunch for 220 guests, tea service and 8 service staff",
    revisions: [
      {
        n: 1,
        callTime: "11:30",
        updated: "16 February · 17:20 PKT",
        whatsapp: [
          "Brand Futures 2027 · Revision 1",
          "Catering: 11:30 PKT on 18 February.",
          "Enter via the kitchen entrance at The Grand Atrium, Islamabad. Onsite: Hira Ahmed.",
          "Your call sheet has setup details and requirements.",
        ],
      },
    ],
  },
  {
    id: "MF-231",
    eventId: "lahore-live",
    event: "Lahore Live",
    bookingId: "MF-231",
    vendor: "Sonic Craft PK",
    vendorSlug: "sonic-craft-pk",
    slot: "Sound and lights",
    cue: "Line check",
    venue: "Expo Centre, Lahore · Hall 2 dock",
    contact: "Sara Malik · Production lead · MEHFLIX messages",
    requirements: "Line array, monitor desk, 8 moving heads and crew",
    revisions: [
      {
        n: 1,
        callTime: "14:00",
        updated: "20 February · 11:05 PKT",
        whatsapp: [
          "Lahore Live · Revision 1",
          "Line check: 14:00 PKT on 23 February.",
          "Enter via the Hall 2 dock at Expo Centre, Lahore. Onsite: Sara Malik.",
          "Your call sheet has setup details and requirements.",
        ],
      },
    ],
  },
];

export const callSheetById = (id: string) => callSheets.find((c) => c.id === id);
export const callSheetsForEvent = (eventId: string) => callSheets.filter((c) => c.eventId === eventId);
/** The partner workspace is signed in as Sonic Craft PK. */
export const partnerCallSheets = () => callSheets.filter((c) => c.vendorSlug === "sonic-craft-pk");

export const eventDate: Record<string, string> = {
  "brand-futures-2027": "18 February 2027",
  "lahore-live": "23 February 2027",
};

export function revisionOf(sheet: CallSheet, rev?: string | number) {
  const n = Number(rev);
  return sheet.revisions.find((r) => r.n === n) ?? sheet.revisions[sheet.revisions.length - 1]!;
}

export function callSheetRows(sheet: CallSheet, r: CallSheetRevision): [string, string][] {
  return [
    ["Recipient", `${sheet.vendor} · ${sheet.slot}`],
    ["Call time", `${r.callTime} PKT · ${eventDate[sheet.eventId] ?? ""}`],
    ["Venue entrance", sheet.venue],
    ["Onsite contact", sheet.contact],
    ["Cue requirements", sheet.requirements],
    ["Revision updated", r.updated],
  ];
}

/* ------------------------------------------------------------------ */
/* Urdu show-day (RTL)                                                 */
/* ------------------------------------------------------------------ */

export const urShowDay = {
  back: "رن شیٹ",
  title: "ایونٹ کا دن",
  subtitle: "برانڈ فیوچرز ۲۰۲۷ · ۱۸ فروری · اسلام آباد",
  now: { label: "ابھی", time: "۰۸:۴۰", title: "سامان کی آمد" },
  next: { label: "اگلا", time: "۰۹:۰۰", title: "ساؤنڈ چیک" },
  cuesTitle: "آج کا شیڈول",
  cues: [
    { time: "۰۶:۰۰", activity: "سامان کی آمد", lead: "اسٹیج ٹیم", status: "in-progress" as CueStatus, label: "جاری ہے" },
    { time: "۰۹:۰۰", activity: "ساؤنڈ چیک", lead: "سونک کرافٹ", status: "next" as CueStatus, label: "اگلا" },
    { time: "۱۰:۰۰", activity: "کلیدی خطاب", lead: "وینیو ٹیم", status: "at-risk" as CueStatus, label: "خطرے میں" },
  ],
  risk: { title: "خطرے میں · کلیدی خطاب", body: "اگر ساؤنڈ چیک میں تاخیر ہو تو تیاری کا وقت کم ہو جائے گا۔" },
  footer: "رن شیٹ نظرِ ثانی ۲ · اپ ڈیٹ ۰۸:۴۰",
  action: "کیو میں تاخیر",
};
