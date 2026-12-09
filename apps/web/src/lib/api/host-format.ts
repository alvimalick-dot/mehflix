/**
 * Date helpers for the host workspace. Pure and client-safe (no server imports),
 * shared by the event wizard, server actions and API adapters.
 * Events are planned in Pakistan time (Asia/Karachi, UTC+5, no DST).
 */

export const HOST_TZ = "Asia/Karachi";
const PKT_OFFSET = "+05:00";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export const isUuid = (s: string | undefined | null): s is string =>
  !!s && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

/** Local Pakistan wall time → ISO instant ("2027-02-18", "10:00" → "2027-02-18T05:00:00.000Z"). */
export function pktInstant(isoDate: string, time: string): string {
  const t = /^\d{1,2}:\d{2}$/.test(time) ? time.padStart(5, "0") : "09:00";
  return new Date(`${isoDate}T${t}:00${PKT_OFFSET}`).toISOString();
}

export function addHours(iso: string, hours: number): string {
  return new Date(new Date(iso).getTime() + hours * 3600_000).toISOString();
}

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: HOST_TZ, ...opts });

/** "09:00" */
export const callTime = (d: string | Date) => fmt({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(d));
/** "18 February" */
export const dayLabel = (d: string | Date) => fmt({ day: "numeric", month: "long" }).format(new Date(d));
/** "18 February 2027" */
export const longDate = (d: string | Date) => fmt({ day: "numeric", month: "long", year: "numeric" }).format(new Date(d));
/** "18 Feb 2027" */
export const shortDate = (d: string | Date) => fmt({ day: "numeric", month: "short", year: "numeric" }).format(new Date(d));
/** "2027-02-18" in Pakistan time. */
export const isoDay = (d: string | Date) => fmt({ year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(d)).split("/").reverse().join("-");

/** "18–19 Feb 2027", "28 Feb – 2 Mar 2027", "18 Feb 2027"; "Date not set" when missing. */
export function dateRange(start?: string | null, end?: string | null, month: "short" | "long" = "short"): string {
  if (!start) return "Date not set";
  const s = new Date(start);
  const e = end ? new Date(end) : s;
  const d = (x: Date, o: Intl.DateTimeFormatOptions) => fmt(o).format(x);
  if (isoDay(s) === isoDay(e)) return d(s, { day: "numeric", month, year: "numeric" });
  const sameMonth = d(s, { month: "numeric", year: "numeric" }) === d(e, { month: "numeric", year: "numeric" });
  if (sameMonth) return `${d(s, { day: "numeric" })}–${d(e, { day: "numeric", month, year: "numeric" })}`;
  return `${d(s, { day: "numeric", month })} – ${d(e, { day: "numeric", month, year: "numeric" })}`;
}

/** "12 min ago", "Yesterday", "3 days ago", "18 Feb". */
export function relativeTime(d: string | Date, now = new Date()): string {
  const t = new Date(d).getTime();
  const mins = Math.round((now.getTime() - t) / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  const days = Math.round(hrs / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  if (days < 14) return "Last week";
  return fmt({ day: "numeric", month: "short" }).format(new Date(d));
}

/** "Today, 10:42", "Mon, 14:02", "18 Feb, 09:00". */
export function messageTime(d: string | Date, now = new Date()): string {
  const when = new Date(d);
  const time = callTime(when);
  if (isoDay(when) === isoDay(now)) return `Today, ${time}`;
  if (isoDay(when) === isoDay(new Date(now.getTime() - 86_400_000))) return `Yesterday, ${time}`;
  if (now.getTime() - when.getTime() < 6 * 86_400_000) return `${fmt({ weekday: "short" }).format(when)}, ${time}`;
  return `${fmt({ day: "numeric", month: "short" }).format(when)}, ${time}`;
}

/**
 * Parse the wizard's free-text date range ("18–19 February 2027", "18 Feb 2027",
 * "28 February – 2 March 2027", "2027-02-18") into ISO days. Null when unreadable.
 */
export function parseDateRange(text: string, fallbackYear = new Date().getFullYear()): { start: string; end: string } | null {
  const iso = text.match(/(\d{4})-(\d{2})-(\d{2})/g);
  if (iso?.length) return { start: iso[0]!, end: iso[iso.length - 1]! };

  const year = Number(text.match(/\b(20\d{2})\b/)?.[1] ?? fallbackYear);
  const monthIdx = (word: string) => MONTHS.findIndex((m) => m.toLowerCase().startsWith(word.toLowerCase().slice(0, 3)));
  // tokens like "18 February", "19" (shares the next month), in order
  const parts = [...text.matchAll(/(\d{1,2})(?:\s+([A-Za-z]{3,}))?/g)]
    .map((m) => ({ day: Number(m[1]), month: m[2] ? monthIdx(m[2]) : -1 }))
    .filter((p) => p.day >= 1 && p.day <= 31);
  if (!parts.length) return null;
  // carry months backwards ("18–19 February" → both February)
  for (let i = parts.length - 2; i >= 0; i--) if (parts[i]!.month < 0) parts[i]!.month = parts[i + 1]!.month;
  if (parts.some((p) => p.month < 0)) return null;
  const toIso = (p: { day: number; month: number }) =>
    `${year}-${String(p.month + 1).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
  const first = parts[0]!;
  const last = parts[parts.length - 1]!;
  return { start: toIso(first), end: toIso(last) };
}

/** Every day from start to end (max 14), as `{ iso, label }` with label "18 February". */
export function daysBetween(start: string, end: string): { iso: string; label: string }[] {
  const out: { iso: string; label: string }[] = [];
  const s = new Date(`${start}T12:00:00${PKT_OFFSET}`);
  const e = new Date(`${end}T12:00:00${PKT_OFFSET}`);
  for (let t = s.getTime(); t <= e.getTime() && out.length < 14; t += 86_400_000) {
    const d = new Date(t);
    out.push({ iso: isoDay(d), label: dayLabel(d) });
  }
  return out;
}
