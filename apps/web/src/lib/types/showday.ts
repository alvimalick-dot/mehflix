/** Show-day run sheet and vendor call-sheet shapes. */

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

export type ShowDayKey = "live" | "crew-on-site" | "review-delay" | "updated" | "acknowledged" | "complete";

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

export const cueStatusLabel: Record<CueStatus, string> = {
  "in-progress": "In progress",
  "on-site": "On site",
  next: "Next",
  "at-risk": "At risk",
  delayed: "Delayed",
  complete: "Complete",
};
