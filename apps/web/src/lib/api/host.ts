/**
 * Host (customer) workspace: events, sessions, quotes, bookings, payments, inbox and notifications.
 * Adapters turn API JSON into the UI shapes the host screens already use (`HostEvent`, `HostQuote`,
 * `Booking`, `Thread`, `Notice`), so the designed components stay unchanged.
 *
 * Server-only (uses the session cookie through `api()`).
 */
import type { RunStatus, Tier } from "@/components/ui";
import type { RunLine } from "@/components/ui/production";
import { pkr } from "@/lib/cn";
import { eventById, hostEvents } from "@/lib/mock";
import type { HostEvent } from "@/lib/types/host";
import { draftEvents, extrasFor, pastEvents, upcomingEvents } from "@/lib/mock-host";
import type { EventExtras, EventSummary, LineVendor } from "@/lib/types/host";
import { bookingById } from "@/lib/mock-host-bookings";
import type { Booking, BookingStage, HostQuote, Notice, QuoteRequest, QuoteRevision, Thread } from "@/lib/types/host";
import { api, ApiError } from "./client";
import { callTime, dateRange, dayLabel, isUuid, isoDay, longDate, messageTime, relativeTime, shortDate } from "./host-format";
import { load, listOf, pick, rupees, type Loaded } from "./load";
import { getVendor, searchVendors } from "./marketplace";
import { getSessionUser } from "./session";

type Obj = Record<string, unknown>;

const str = (o: unknown, ...keys: string[]) => pick<string>(o, ...keys);
const arr = (o: unknown, key: string): Obj[] => {
  const v = pick<unknown>(o, key);
  return Array.isArray(v) ? (v as Obj[]) : [];
};
const byTime = (key: string) => (a: Obj, b: Obj) => new Date(str(a, key) ?? 0).getTime() - new Date(str(b, key) ?? 0).getTime();

/** Run a secondary request; a failure there shouldn't blank the whole screen. */
async function optional<T>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    console.warn(`[mehflix api] ${label} unavailable:`, err instanceof Error ? err.message : err);
    return fallback;
  }
}

/**
 * Detail pages: API record for UUIDs; the demo record for readable demo ids (or when the API
 * says the id doesn't exist); `null` → the page calls `notFound()`.
 */
export async function loadDetail<T>(id: string, fetcher: (id: string) => Promise<T>, demo: () => T | null | undefined): Promise<Loaded<T | null>> {
  const demoOrNull = () => demo() ?? null;
  if (!isUuid(id)) {
    const d = demoOrNull();
    return { data: d, source: "demo", reason: d ? "Sample record — showing demo data." : undefined };
  }
  const loaded = await load<T | null>(
    async () => {
      try {
        return await fetcher(id);
      } catch (err) {
        if (err instanceof ApiError && (err.status === 404 || err.status === 400 || err.status === 403)) return null;
        throw err;
      }
    },
    demoOrNull,
    { needsAuth: true },
  );
  return loaded;
}

/* ------------------------------------------------------------------ */
/* Raw endpoints                                                       */
/* ------------------------------------------------------------------ */

const fetchEvents = async () => listOf<Obj>(await api("/api/events", { auth: "required" }));
const fetchEvent = async (id: string) => {
  const res = await api<Obj>(`/api/events/${id}`, { auth: "required" });
  return (pick<Obj>(res, "data", "event") ?? res) as Obj;
};
const fetchBookings = async () => listOf<Obj>(await api("/api/bookings", { auth: "required", query: { role: "customer" } }));
const fetchBooking = async (id: string) => {
  const res = await api<Obj>(`/api/bookings/${id}`, { auth: "required" });
  return (pick<Obj>(res, "data", "booking") ?? res) as Obj;
};
/** NB: currently shadowed by `GET /api/bookings/:bookingId` in the API (returns 400); see report. */
const fetchQuoteRequests = async () => listOf<Obj>(await api("/api/bookings/quote-requests", { auth: "required" }));
const fetchShortlists = async (eventId: string, sessionId: string) =>
  listOf<Obj>(await api(`/api/events/${eventId}/sessions/${sessionId}/shortlists`, { auth: "required" }));

/* ------------------------------------------------------------------ */
/* Events → run sheet                                                  */
/* ------------------------------------------------------------------ */

const CLOSED_BOOKING = ["cancelled", "rejected", "expired"];
const BOOKING_RANK: Record<string, number> = { paid: 4, completed: 3, accepted: 2, requested: 1 };

export type SessionInfo = { id: string; name: string; startsAt: string; endsAt: string; day: string };
export type ChecklistItem = { id: string; label: string; kind: string; isRequired: boolean; done: boolean };

export type HostEventView = {
  event: HostEvent;
  extras: EventExtras;
  /** True for API events: links use API ids, actions call the API. */
  live: boolean;
  sessions: SessionInfo[];
  /** Days the event spans (`{ value: iso, label }`), for the add-line form. */
  days: { value: string; label: string }[];
  checklist: ChecklistItem[];
  status: string;
  startsOn: string | null;
  endsOn: string | null;
};

function sessionLabel(s: Obj) {
  return str(s, "name", "kind") ?? "Session";
}

function liveQuotes(qr: Obj): Obj[] {
  return arr(qr, "inquiries").flatMap((i) => arr(i, "quotes"));
}

function lineFor(session: Obj, bookings: Obj[], qrs: Obj[]): RunLine {
  const id = str(session, "id");
  const name = str(session, "name");
  const kind = str(session, "kind");
  const line: RunLine = {
    time: str(session, "startsAt") ? callTime(str(session, "startsAt")!) : "--:--",
    activity: sessionLabel(session),
    slot: kind && kind !== name ? kind : (str(session, "venueText") ?? "Any vendor"),
    status: "add",
  };

  const booked = bookings
    .filter((b) => str(b, "eventSession.id", "eventSessionId") === id && !CLOSED_BOOKING.includes(str(b, "status") ?? ""))
    .sort((a, b) => (BOOKING_RANK[str(b, "status")!] ?? 0) - (BOOKING_RANK[str(a, "status")!] ?? 0))[0];
  if (booked) {
    const st = str(booked, "status");
    const href = `/host/bookings/${str(booked, "id")}`;
    if (st === "paid") return { ...line, status: "paid", href };
    if (st === "completed") return { ...line, status: "booked", statusLabel: "Completed", href };
    if (st === "accepted") return { ...line, status: "booked", statusLabel: "Accepted · pay advance", href };
    return { ...line, status: "waiting", statusLabel: "Booking requested", href };
  }

  const requests = qrs.filter((q) => str(q, "eventSessionId", "eventSession.id") === id);
  const open = requests.flatMap(liveQuotes).filter((q) => (str(q, "status") ?? "sent") === "sent");
  if (open.length) {
    return { ...line, status: "quotes", statusLabel: `${open.length} ${open.length === 1 ? "quote" : "quotes"} in`, href: `/host/quotes/compare?request=${str(requests[0], "id")}` };
  }
  if (requests.length) return { ...line, status: "waiting" };
  return line;
}

function vendorsFor(session: Obj, bookings: Obj[], qrs: Obj[], shortlists: Obj[]): LineVendor[] {
  const id = str(session, "id");
  const out: LineVendor[] = [];
  const add = (name: string | undefined, detail: string) => {
    if (name && !out.some((v) => v.name === name)) out.push({ name, detail });
  };
  for (const b of bookings.filter((b) => str(b, "eventSession.id", "eventSessionId") === id)) {
    const st = str(b, "status") ?? "requested";
    add(str(b, "vendor.businessName", "vendor.name"), `${pkr(rupees(str(b, "agreedAmount")))} · ${BOOKING_LABEL[st] ?? st}`);
  }
  for (const qr of qrs.filter((q) => str(q, "eventSessionId", "eventSession.id") === id)) {
    for (const inv of arr(qr, "vendors")) {
      const vendorId = str(inv, "vendorId", "vendor.id");
      const quotes = arr(qr, "inquiries")
        .filter((i) => str(i, "vendorId") === vendorId)
        .flatMap((i) => arr(i, "quotes"))
        .sort(byTime("createdAt"));
      const latest = quotes[quotes.length - 1];
      add(
        str(inv, "vendor.businessName", "vendor.name"),
        latest ? `${pkr(rupees(str(latest, "subtotalAmount")))} · Revision ${quotes.length}` : "Quote requested",
      );
    }
  }
  for (const s of shortlists) add(str(s, "vendor.businessName", "vendor.name"), "Shortlisted");
  return out;
}

const EVENT_STAGE: Record<string, string> = {
  draft: "In planning",
  planning: "In planning",
  booked: "Booked",
  completed: "Completed",
  cancelled: "Cancelled",
};

const BOOKING_LABEL: Record<string, string> = {
  requested: "Requested",
  accepted: "Accepted",
  paid: "Advance paid",
  completed: "Completed",
  cancelled: "Cancelled",
  rejected: "Declined by vendor",
  expired: "Expired",
};

function toEventView(e: Obj, bookings: Obj[], qrs: Obj[], shortlists: Obj[][] = [], owner = "You"): HostEventView {
  const id = str(e, "id");
  const title = str(e, "title", "name");
  if (!id || !title) throw new Error("Event is missing id or title");

  const sessions = arr(e, "sessions").sort(byTime("startsAt"));
  const sessionIds = new Set(sessions.map((s) => str(s, "id")));
  const firstStart = str(sessions[0], "startsAt");
  const lastEnd = str(sessions[sessions.length - 1], "endsAt", "startsAt");
  const startsOn = str(e, "startsOn") ?? firstStart ?? null;
  const endsOn = str(e, "endsOn") ?? lastEnd ?? startsOn;

  const eventBookings = bookings.filter((b) => sessionIds.has(str(b, "eventSession.id", "eventSessionId")));
  const spent = eventBookings
    .filter((b) => !CLOSED_BOOKING.includes(str(b, "status") ?? ""))
    .reduce((n, b) => n + rupees(str(b, "agreedAmount")), 0);
  const budget = rupees(str(e, "budgetMax", "budgetMin"));
  const status = str(e, "status") ?? "draft";

  const lines = sessions.map((s) => lineFor(s, bookings, qrs));
  const shortlistNames = [...new Set(shortlists.flat().map((s) => str(s, "vendor.businessName", "vendor.name")).filter((n): n is string => !!n))];

  const days: { value: string; label: string }[] = [];
  if (startsOn) {
    const s = new Date(isoDay(startsOn) + "T12:00:00+05:00").getTime();
    const end = new Date(isoDay(endsOn ?? startsOn) + "T12:00:00+05:00").getTime();
    for (let t = s; t <= end && days.length < 14; t += 86_400_000) days.push({ value: isoDay(new Date(t)), label: dayLabel(new Date(t)) });
  }

  const event: HostEvent = {
    id,
    name: title,
    city: str(e, "city.name") ?? "City not set",
    dates: dateRange(startsOn, endsOn),
    guests: Number(pick(e, "guestCount") ?? 0),
    stage:
      status === "draft" && sessions.length === 0
        ? "Draft"
        : lines.some((l) => l.status === "quotes")
          ? "Quotes in"
          : lines.length > 0 && lines.every((l) => l.status === "paid" || l.status === "booked")
            ? "Booked"
            : (EVENT_STAGE[status] ?? status),
    budget,
    type: str(e, "type.name") ?? "Event",
    lines,
  };

  const extras: EventExtras = {
    dateLabel: dateRange(startsOn, endsOn, "long"),
    dayLabel: firstStart ? dayLabel(firstStart) : startsOn ? dayLabel(startsOn) : "Date not set",
    spent,
    budgetCap: budget,
    shortlist: shortlistNames,
    team: [{ name: owner, role: "Owner" }, ...(str(e, "company.name") ? [{ name: str(e, "company.name")!, role: "Company" }] : [])],
    lineVendors: sessions.map((s, i) => vendorsFor(s, bookings, qrs, shortlists[i] ?? [])),
  };

  return {
    event,
    extras,
    live: true,
    sessions: sessions.map((s) => ({
      id: str(s, "id")!,
      name: sessionLabel(s),
      startsAt: str(s, "startsAt")!,
      endsAt: str(s, "endsAt") ?? str(s, "startsAt")!,
      day: str(s, "startsAt") ? isoDay(str(s, "startsAt")!) : "",
    })),
    days,
    checklist: arr(e, "checklistItems").map((c) => ({
      id: str(c, "id")!,
      label: str(c, "label") ?? "Checklist item",
      kind: str(c, "kind") ?? "checklist",
      isRequired: Boolean(pick(c, "isRequired")),
      done: Boolean(pick(c, "completedAt")),
    })),
    status,
    startsOn,
    endsOn,
  };
}

export function demoEventView(e: HostEvent): HostEventView {
  return {
    event: e,
    extras: extrasFor(e),
    live: false,
    sessions: [],
    days: [
      { value: "18 February", label: "18 February" },
      { value: "19 February", label: "19 February" },
    ],
    checklist: [],
    status: "planning",
    startsOn: null,
    endsOn: null,
  };
}

export const demoEventViews = () => hostEvents.map(demoEventView);

async function ownerName() {
  return (await getSessionUser())?.displayName || "You";
}

/** All events with run-sheet status, next event first (undated drafts last). */
export async function getHostEvents(): Promise<HostEventView[]> {
  const [events, bookings, qrs, owner] = await Promise.all([
    fetchEvents(),
    optional("bookings", fetchBookings, []),
    optional("quote requests", fetchQuoteRequests, []),
    ownerName(),
  ]);
  const views = events.map((e) => toEventView(e, bookings, qrs, [], owner));
  const today = isoDay(new Date());
  const rank = (v: HostEventView) => (v.startsOn ? (isoDay(v.endsOn ?? v.startsOn) < today ? 2 : 0) : 1);
  return views.sort((a, b) => rank(a) - rank(b) || (a.startsOn ?? "").localeCompare(b.startsOn ?? ""));
}

export function isPast(v: HostEventView) {
  return v.status === "completed" || v.status === "cancelled" || (!!v.endsOn && isoDay(v.endsOn) < isoDay(new Date()));
}
export function isDraft(v: HostEventView) {
  return !isPast(v) && v.status === "draft" && v.sessions.length === 0 && !v.startsOn;
}

export type EventTabs = { upcoming: EventSummary[]; drafts: EventSummary[]; past: EventSummary[] };

export async function getEventTabs(): Promise<EventTabs> {
  const views = await getHostEvents();
  const summary = (v: HostEventView): EventSummary => ({
    id: v.event.id,
    name: v.event.name,
    meta: `${v.event.city} · ${v.event.dates} · ${v.event.guests} guests · ${isPast(v) ? (EVENT_STAGE[v.status] === "Cancelled" ? "Cancelled" : "Completed") : v.event.stage}`,
    href: `/host/events/${v.event.id}`,
  });
  return {
    upcoming: views.filter((v) => !isPast(v) && !isDraft(v)).map(summary),
    drafts: views.filter(isDraft).map(summary),
    past: views.filter(isPast).map(summary),
  };
}

export const demoEventTabs = (): EventTabs => ({ upcoming: upcomingEvents, drafts: draftEvents, past: pastEvents });

/** One event with sessions, bookings, quote requests, shortlists and checklist. */
export async function getHostEvent(id: string): Promise<HostEventView> {
  const [event, bookings, qrs, owner] = await Promise.all([
    fetchEvent(id),
    optional("bookings", fetchBookings, []),
    optional("quote requests", fetchQuoteRequests, []),
    ownerName(),
  ]);
  const sessions = arr(event, "sessions").sort(byTime("startsAt"));
  const shortlists = await Promise.all(
    sessions.map((s) => optional("shortlists", () => fetchShortlists(id, str(s, "id")!), [] as Obj[])),
  );
  return toEventView(event, bookings, qrs, shortlists, owner);
}

export function loadHostEvent(id: string) {
  return loadDetail(id, getHostEvent, () => {
    const e = eventById(id);
    return e ? demoEventView(e) : null;
  });
}

/* ------------------------------------------------------------------ */
/* Quotes                                                              */
/* ------------------------------------------------------------------ */

export type LiveQuote = HostQuote & { revisionIds: string[]; vendorId?: string; requestId: string };
export type QuoteBundle = { requests: QuoteRequest[]; quotes: LiveQuote[] };

const TIERS: Tier[] = ["listed", "verified", "trusted"];

type SessionRef = { eventId: string; eventName: string; label: string };

function sessionIndex(events: Obj[]): Map<string, SessionRef> {
  const map = new Map<string, SessionRef>();
  for (const e of events) {
    for (const s of arr(e, "sessions")) {
      const start = str(s, "startsAt");
      map.set(str(s, "id")!, {
        eventId: str(e, "id")!,
        eventName: str(e, "title") ?? "Event",
        label: `${sessionLabel(s)}${start ? ` · ${callTime(start)}` : ""}`,
      });
    }
  }
  return map;
}

function toRevision(q: Obj, n: number, prev?: QuoteRevision): QuoteRevision {
  const price = rupees(str(q, "subtotalAmount", "amount", "total"));
  const items = arr(q, "items");
  const terms = items.map((it) => {
    const qty = Number(pick(it, "quantity") ?? 1);
    const unit = rupees(str(it, "unitAmount"));
    return { label: str(it, "label") ?? "Item", value: qty > 1 ? `${qty} × ${pkr(unit)}` : pkr(rupees(str(it, "amount")) || unit) };
  });
  const termsText = str(q, "terms");
  if (termsText) terms.push({ label: "Terms", value: termsText });
  return {
    n,
    price,
    delta: prev ? price - prev.price : undefined,
    terms,
    excerpt: [
      items.map((it) => `${str(it, "label") ?? "Item"}: ${pkr(rupees(str(it, "amount")))}`).join("\n"),
      termsText ?? "",
    ].filter(Boolean),
  };
}

function toBundle(qrs: Obj[], events: Obj[]): QuoteBundle {
  const sessions = sessionIndex(events);
  const quotes: LiveQuote[] = [];
  const requests: QuoteRequest[] = qrs.map((qr) => {
    const qrId = str(qr, "id")!;
    const ref = sessions.get(str(qr, "eventSessionId", "eventSession.id") ?? "");
    const invited = arr(qr, "vendors");
    const vendorOf = (vendorId?: string) => invited.find((v) => str(v, "vendorId", "vendor.id") === vendorId);
    const ids: string[] = [];

    for (const inq of arr(qr, "inquiries")) {
      const list = arr(inq, "quotes").sort(byTime("createdAt"));
      if (!list.length) continue;
      const revisions: QuoteRevision[] = [];
      list.forEach((q, i) => revisions.push(toRevision(q, i + 1, revisions[i - 1])));
      const latest = list[list.length - 1]!;
      const vendorId = str(inq, "vendorId", "vendor.id");
      const inv = vendorOf(vendorId);
      const tier = str(inv, "vendor.trustTier");
      const st = str(latest, "status") ?? "sent";
      const expires = str(latest, "expiresAt");
      const q: LiveQuote = {
        id: str(latest, "id")!,
        revisionIds: list.map((x) => str(x, "id")!),
        vendorId,
        requestId: qrId,
        vendorSlug: str(inv, "vendor.slug") ?? vendorId ?? "",
        vendor: str(inv, "vendor.businessName", "vendor.name") ?? "Vendor",
        tier: TIERS.includes(tier as Tier) ? (tier as Tier) : "listed",
        event: ref?.eventName ?? str(qr, "title") ?? "Event",
        eventId: ref?.eventId ?? "",
        slot: ref?.label ?? str(qr, "title") ?? "Quote",
        scope: str(qr, "title") ?? "Quote",
        validUntil: expires ? dayLabel(expires) : "no expiry set",
        responseTime: `Sent ${relativeTime(str(latest, "createdAt") ?? new Date())}`,
        status: st === "accepted" ? "accepted" : st === "sent" ? "open" : "declined",
        revisions,
      };
      quotes.push(q);
      ids.push(q.id);
    }

    const qrStatus = str(qr, "status") ?? "open";
    const open = quotes.filter((q) => ids.includes(q.id) && q.status === "open").length;
    let status: RunStatus = "waiting";
    let statusLabel: string | undefined;
    if (qrStatus === "expired") [status, statusLabel] = ["expired", "Request expired"];
    else if (qrStatus === "awarded") [status, statusLabel] = ["booked", "Quote accepted"];
    else if (qrStatus === "closed") [status, statusLabel] = ["declined", "Closed"];
    else if (open) [status, statusLabel] = ["quotes", `${open} ${open === 1 ? "quote" : "quotes"} in`];

    const categories = [...new Set(invited.map((v) => str(v, "vendor.category.name")).filter((c): c is string => !!c))];
    return {
      id: qrId,
      event: ref?.eventName ?? "Event",
      eventId: ref?.eventId ?? "",
      slot: ref?.label ?? str(qr, "title") ?? "Quote request",
      category: categories.join(", ") || "Vendors",
      sent: str(qr, "createdAt") ? dayLabel(str(qr, "createdAt")!) : "",
      invited: invited.map((v) => str(v, "vendor.businessName", "vendor.name") ?? "Vendor"),
      quoteIds: ids,
      status,
      statusLabel,
    };
  });
  return { requests, quotes };
}

export async function getQuoteBundle(): Promise<QuoteBundle> {
  const [qrs, events] = await Promise.all([fetchQuoteRequests(), optional("events", fetchEvents, [])]);
  return toBundle(qrs, events);
}

/** Quote by its latest id or any earlier revision id. */
export async function getHostQuote(id: string): Promise<LiveQuote | null> {
  const { quotes } = await getQuoteBundle();
  return quotes.find((q) => q.id === id || q.revisionIds.includes(id)) ?? null;
}

/** Open quotes for the overview card; empty when the endpoint isn't reachable. */
export async function getOpenQuotes(): Promise<LiveQuote[]> {
  return (await getQuoteBundle()).quotes.filter((q) => q.status === "open");
}

/* Request a quote ---------------------------------------------------- */

export type RequestContext = {
  eventId: string | null;
  eventName: string;
  city: string;
  categoryName: string;
  options: { slug: string; name: string; tierLabel: string; category: string }[];
  initial: string[];
  sessions: { id: string; activity: string; when: string; whenShort: string; text: string }[];
};

const TIER_LABEL = { listed: "Listed", verified: "Verified", trusted: "Trusted" } as const;

export async function getRequestContext(vendorSlug?: string, eventId?: string): Promise<RequestContext> {
  const [events, picked] = await Promise.all([
    fetchEvents(),
    vendorSlug ? optional("vendor", () => getVendor(vendorSlug).then((r) => r.vendor), null) : Promise.resolve(null),
  ]);
  const today = isoDay(new Date());
  const withSessions = events.filter((e) => arr(e, "sessions").length > 0);
  const upcoming = withSessions.filter((e) => arr(e, "sessions").some((s) => isoDay(str(s, "startsAt") ?? today) >= today));
  const event = events.find((e) => str(e, "id") === eventId) ?? upcoming[0] ?? withSessions[0] ?? events[0];

  const category = picked?.categorySlug ?? "sound-and-lights";
  const pool = await optional("vendor search", async () => (await searchVendors({ category, pageSize: 12 })).items, [] as Awaited<ReturnType<typeof searchVendors>>["items"]);
  if (picked && !pool.some((v) => v.id === picked.id)) pool.unshift(picked);

  const sessions = event ? arr(event, "sessions").sort(byTime("startsAt")) : [];
  return {
    eventId: str(event, "id") ?? null,
    eventName: str(event, "title") ?? "No event yet",
    city: str(event, "city.name") ?? "City not set",
    categoryName: picked?.category ?? pool[0]?.category ?? "Sound & lights",
    options: pool.map((v) => ({ slug: v.id, name: v.name, tierLabel: TIER_LABEL[v.tier], category: v.category })),
    initial: picked ? [picked.id] : pool.slice(0, 2).map((v) => v.id),
    sessions: sessions.map((s) => {
      const start = str(s, "startsAt");
      const time = start
        ? new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Karachi", hour: "numeric", minute: "2-digit" }).format(new Date(start)).replace(":00", "")
        : "";
      return {
        id: str(s, "id")!,
        activity: sessionLabel(s),
        when: start ? `${dayLabel(start)}, ${time}` : "Time not set",
        whenShort: start ? shortDate(start).replace(/ \d{4}$/, "") : "",
        text: "",
      };
    }),
  };
}

/* ------------------------------------------------------------------ */
/* Bookings                                                            */
/* ------------------------------------------------------------------ */

export type LiveBooking = Booking & {
  live: boolean;
  status: string;
  /** Deposit already paid (stub provider) — from the booking's payments. */
  paidAdvance: number;
  whatsapp?: string;
};

function toBooking(b: Obj, sessions: Map<string, SessionRef>, phone?: string): LiveBooking {
  const id = str(b, "id");
  if (!id) throw new Error("Booking is missing id");
  const status = str(b, "status") ?? "requested";
  const start = str(b, "startAt", "eventSession.startsAt");
  const ref = sessions.get(str(b, "eventSession.id", "eventSessionId") ?? "");
  const stage: BookingStage = (["requested", "accepted", "paid", "completed"] as const).includes(status as BookingStage)
    ? (status as BookingStage)
    : "requested";
  const paid = arr(b, "payments")
    .filter((p) => str(p, "kind") === "deposit" && str(p, "status") === "succeeded")
    .reduce((n, p) => n + rupees(str(p, "amount")), 0);
  const vendor = str(b, "vendor.businessName", "vendor.name") ?? "Vendor";
  return {
    id,
    quoteId: str(b, "quote.id", "quoteId") ?? "",
    vendor,
    vendorSlug: str(b, "vendor.slug") ?? "",
    vendorPhone: phone ?? "",
    event: ref?.eventName ?? str(b, "eventSession.name") ?? "Event",
    eventId: ref?.eventId ?? "",
    activity: str(b, "eventSession.name", "package.name") ?? str(b, "vendor.category") ?? "Booking",
    callTime: start ? callTime(start) : "--:--",
    date: start ? longDate(start) : "Date not set",
    city: str(b, "vendor.city") ?? "",
    total: rupees(str(b, "agreedAmount")),
    advance: rupees(str(b, "depositAmount")),
    stage,
    live: true,
    status,
    statusLabel: BOOKING_LABEL[status] ?? status,
    closed: CLOSED_BOOKING.includes(status),
    paidAdvance: paid,
    whatsapp: phone
      ? `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(`Hi ${vendor}, about MEHFLIX booking ${id.slice(0, 8)}.`)}`
      : undefined,
  };
}

export async function getHostBookings(): Promise<LiveBooking[]> {
  const [bookings, events] = await Promise.all([fetchBookings(), optional("events", fetchEvents, [])]);
  const sessions = sessionIndex(events);
  return bookings.map((b) => toBooking(b, sessions));
}

export async function getHostBooking(id: string): Promise<LiveBooking> {
  const [booking, events] = await Promise.all([fetchBooking(id), optional("events", fetchEvents, [])]);
  const slug = str(booking, "vendor.slug");
  const phone = slug
    ? await optional("vendor contact", async () => {
        const v = await api<Obj>(`/api/vendors/${encodeURIComponent(slug)}`, { auth: "none", revalidate: 300 });
        return str(pick<Obj>(v, "data", "vendor") ?? v, "phone", "whatsapp");
      }, undefined)
    : undefined;
  return toBooking(booking, sessionIndex(events), phone);
}

export function demoBooking(b: Booking): LiveBooking {
  return {
    ...b,
    live: false,
    status: b.stage,
    paidAdvance: b.stage === "paid" || b.stage === "completed" ? b.advance : 0,
    whatsapp: `https://wa.me/${b.vendorPhone.replace(/\D/g, "")}`,
  };
}

export const loadBooking = (id: string) =>
  loadDetail<LiveBooking | null>(id, getHostBooking, () => {
    const b = bookingById(id);
    return b ? demoBooking(b) : null;
  });

/** Short reference shown in the UI for API bookings ("MF-3F9A1C2B"); demo ids pass through. */
export const bookingRef = (id: string): string => (isUuid(id) ? `MF-${id.slice(0, 8).toUpperCase()}` : String(id).toUpperCase());

/* ------------------------------------------------------------------ */
/* Inbox                                                               */
/* ------------------------------------------------------------------ */

export type Inbox = { threads: (Thread & { vendorSlug?: string; vendorId?: string })[]; activeId: string | null; live: boolean };

export async function getInbox(threadParam?: string): Promise<Inbox> {
  const convs = listOf<Obj>(await api("/api/conversations", { auth: "required" }));
  const threads = convs.map((c) => {
    const last = pick<Obj>(c, "lastMessage");
    const me = str(c, "customerUserId");
    return {
      id: str(c, "id")!,
      vendorSlug: str(c, "vendor.slug"),
      vendorId: str(c, "vendorId", "vendor.id"),
      from: str(c, "vendor.businessName", "vendor.name") ?? "Vendor",
      preview: last ? (str(last, "body") ?? "") : str(c, "eventSession.name") ? `About ${str(c, "eventSession.name")}` : "No messages yet",
      when: relativeTime(str(c, "lastMessageAt", "createdAt") ?? new Date()),
      unread: !!last && str(last, "senderUserId") !== me && !pick(last, "readAt"),
      messages: [] as Thread["messages"],
    };
  });
  const active =
    threads.find((t) => t.id === threadParam || t.vendorSlug === threadParam || t.vendorId === threadParam) ?? threads[0];
  if (active) {
    const conv = convs.find((c) => str(c, "id") === active.id);
    const me = str(conv, "customerUserId");
    const res = await api<unknown>(`/api/conversations/${active.id}/messages`, { auth: "required", query: { limit: 50 } });
    active.messages = listOf<Obj>(res).map((m) => ({
      from: str(m, "senderUserId", "sender.id") === me ? ("host" as const) : ("vendor" as const),
      text: str(m, "body") ?? "",
      when: messageTime(str(m, "createdAt") ?? new Date()),
    }));
    active.unread = false; // opening the thread marks it read in the API
  }
  return { threads, activeId: active?.id ?? null, live: true };
}

/* ------------------------------------------------------------------ */
/* Notifications                                                       */
/* ------------------------------------------------------------------ */

export type LiveNotice = Notice & { live: boolean };

const NOTICE_COPY: Record<string, { kind: Notice["kind"]; title: string; body?: string }> = {
  "event.created": { kind: "event", title: "Event created", body: "Your run sheet is ready to fill" },
  "quote_request.received": { kind: "quote", title: "Quote request sent" },
  "quote.received": { kind: "quote", title: "Quote received", body: "A vendor replied to your request" },
  "booking.requested": { kind: "booking", title: "Booking requested", body: "Waiting for the vendor to accept" },
  "booking.created_from_quote": { kind: "booking", title: "Quote accepted", body: "Booking requested from the quote" },
  "booking.accepted": { kind: "booking", title: "Booking accepted", body: "Pay the protected advance to confirm" },
  "booking.rejected": { kind: "booking", title: "Booking declined", body: "The vendor can’t take this booking" },
  "booking.completed": { kind: "booking", title: "Booking completed", body: "Tell other hosts how it went" },
  "booking.cancelled": { kind: "booking", title: "Booking cancelled" },
  "booking.expired": { kind: "booking", title: "Booking expired" },
  "booking.paid": { kind: "payment", title: "Advance paid" },
  "payment.deposit_succeeded": { kind: "payment", title: "Advance received", body: "Your advance is protected until completion" },
  "payment.refunded": { kind: "payment", title: "Refund issued" },
  "message.received": { kind: "message", title: "New message" },
};

function noticeHref(payload: unknown): string {
  const id = (k: string) => str(payload, k);
  if (id("conversationId")) return `/host/inbox?thread=${id("conversationId")}`;
  if (id("quoteId")) return `/host/quotes/${id("quoteId")}`;
  if (id("bookingId")) return `/host/bookings/${id("bookingId")}`;
  if (id("quoteRequestId")) return "/host/quotes";
  if (id("eventId")) return `/host/events/${id("eventId")}`;
  return "/host/notifications";
}

export async function getNotifications(): Promise<LiveNotice[]> {
  const res = await api<unknown>("/api/notifications", { auth: "required", query: { pageSize: 50 } });
  return listOf<Obj>(res).map((n) => {
    const type = str(n, "type") ?? "";
    const copy = NOTICE_COPY[type] ?? { kind: type.startsWith("payment") ? "payment" : type.startsWith("quote") ? "quote" : "booking", title: type.replace(/[._]/g, " ") || "Update" };
    const payload = pick<Obj>(n, "payload");
    const bookingId = str(payload, "bookingId");
    return {
      id: str(n, "id")!,
      kind: copy.kind,
      title: copy.title,
      body: copy.body ?? (bookingId ? `Booking ${bookingRef(bookingId)}` : ""),
      when: relativeTime(str(n, "createdAt") ?? new Date()),
      href: noticeHref(payload),
      unread: !pick(n, "readAt"),
      live: true,
    };
  });
}
