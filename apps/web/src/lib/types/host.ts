/** Host (customer) workspace shapes. Amounts are whole rupees. */
import type { RunStatus, Tier } from "@/components/ui";
import type { RunLine } from "@/components/ui/production";

export type HostEvent = {
  id: string;
  name: string;
  city: string;
  dates: string;
  guests: number;
  stage: string;
  budget: number;
  type: string;
  lines: RunLine[];
};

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

export type EventSummary = { id: string; name: string; meta: string; href: string };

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

export type Thread = {
  id: string;
  from: string;
  preview: string;
  when: string;
  unread?: boolean;
  messages: { from: "host" | "vendor" | "system"; text: string; when: string }[];
};

/** Stage quote (one vendor's revisions for a run-sheet slot). */
export type Quote = {
  id: string;
  vendorSlug: string;
  vendor: string;
  tier: Tier;
  slot: string;
  scope: string;
  validUntil: string;
  responseTime: string;
  revisions: { n: number; price: number; delta?: number }[];
  includes: string[];
};

export type Notice = {
  id: string;
  kind: "quote" | "booking" | "payment" | "team" | "message" | "event";
  title: string;
  body: string;
  when: string;
  href: string;
  unread?: boolean;
};
