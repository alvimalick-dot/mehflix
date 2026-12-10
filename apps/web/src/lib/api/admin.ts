/**
 * Marketplace admin data (`/api/admin/*`, `/api/config/*`, `/api/notifications`).
 * Adapters map API JSON into the shapes in `lib/types/admin.ts` that `components/admin/*` use,
 * so the screens don't change when the API does. Every read here needs a reviewer or super_admin session.
 */
import type { Tier } from "@/components/ui";
import type { Account, Dispute, FlaggedReview, Verification, VerificationDoc, VerificationStatus, VendorCommissionRow } from "@/lib/types/admin";
import { api, ApiError } from "./client";
import { listOf, pick, rupees } from "./load";

type Obj = Record<string, unknown>;

export type Paged<T> = { items: T[]; total: number; page: number; pageSize: number };

/** API page size limit (MAX_PAGE_SIZE in packages/shared). */
const MAX_PAGE = 100;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (id: string) => UUID.test(id);
/** Short, readable reference for a UUID ("3f2a9c1e"). */
export const shortId = (id: string | null | undefined) => (!id ? "" : isUuid(id) ? id.slice(0, 8) : id);

function paged<T>(res: unknown, adapt: (x: Obj) => T, fallbackPage = 1): Paged<T> {
  const items = listOf<Obj>(res).map(adapt);
  return {
    items,
    total: Number(pick(res, "total", "meta.total", "pagination.total") ?? items.length),
    page: Number(pick(res, "page", "meta.page") ?? fallbackPage),
    pageSize: Number(pick(res, "pageSize", "meta.pageSize") ?? items.length),
  };
}

const str = (v: unknown, fallback = "") => (typeof v === "string" && v.trim() ? v : fallback);
const date = (v: unknown) => {
  const d = v ? new Date(String(v)) : null;
  return d && !Number.isNaN(d.getTime()) ? d : null;
};

/** "29 Jan 2027 · 14:08" in Pakistan time, as the designs show. */
export function pkTime(v: unknown): string {
  const d = date(v);
  if (!d) return "—";
  const day = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Karachi" });
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Karachi" });
  return `${day} · ${time}`;
}

/** "14:20" today, "Yesterday", else "29 Jan". */
function relativeDay(v: unknown): string {
  const d = date(v);
  if (!d) return "";
  const fmt = (x: Date) => x.toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" });
  const today = fmt(new Date());
  const yesterday = fmt(new Date(Date.now() - 86_400_000));
  if (fmt(d) === today) return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Karachi" });
  if (fmt(d) === yesterday) return "Yesterday";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Karachi" });
}

const humanize = (s: string) => {
  const t = s.replace(/[._]/g, " ").trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/* ------------------------------------------------------------------ */
/* Verification                                                        */
/* ------------------------------------------------------------------ */

type Stage = NonNullable<Verification["stage"]>;

const STAGE_LABEL: Record<Stage, VerificationStatus> = {
  draft: "Draft",
  submitted: "Needs review",
  under_review: "Under review",
  needs_more_info: "Needs info",
  rejected: "Rejected",
  approved: "Approved",
};

const DOC_KIND: Record<string, string> = {
  id: "Identity document",
  business_reg: "Registration document",
  utility_bill: "Utility bill",
  photos: "Photos",
  link: "Link",
  other: "Other document",
};

const TIERS: Tier[] = ["listed", "verified", "trusted"];
const SLA_MINUTES = 48 * 60;

function sla(stage: Stage, submittedAt: Date | null): { slaLeft: string; slaMinutes: number; overdue?: boolean } {
  if (stage !== "submitted" && stage !== "under_review") {
    return { slaLeft: stage === "needs_more_info" ? "Paused" : "—", slaMinutes: Number.MAX_SAFE_INTEGER };
  }
  if (!submittedAt) return { slaLeft: "—", slaMinutes: Number.MAX_SAFE_INTEGER };
  const left = SLA_MINUTES - Math.floor((Date.now() - submittedAt.getTime()) / 60_000);
  const pad = (n: number) => String(n).padStart(2, "0");
  if (left < 0) return { slaLeft: `Overdue ${pad(Math.floor(-left / 60))}h`, slaMinutes: left, overdue: true };
  return { slaLeft: `${Math.floor(left / 60)}h ${pad(left % 60)}m`, slaMinutes: left };
}

function docLines(d: Obj): string[] {
  const size = Number(pick(d, "sizeBytes") ?? 0);
  const sizeText = size >= 1024 * 1024 ? `${(size / 1024 / 1024).toFixed(1)} MB` : size ? `${Math.max(1, Math.round(size / 1024))} KB` : "";
  const mime = str(pick(d, "mime"));
  const status = str(pick(d, "reviewStatus"), "pending");
  return [
    [mime.split("/").pop()?.toUpperCase(), sizeText].filter(Boolean).join(" · ") || "File",
    `Document check: ${humanize(status)}`,
    `Uploaded ${pkTime(pick(d, "createdAt"))}`,
  ];
}

export function toVerification(v: Obj): Verification {
  const id = str(pick(v, "id"));
  const name = str(pick(v, "businessName", "name"));
  if (!id || !name) throw new Error("Vendor is missing id or business name");

  const stage = str(pick(v, "verificationStatus", "status"), "submitted") as Stage;
  const events = (pick<Obj[]>(v, "verificationEvents") ?? []).filter(Boolean);
  const submittedEvent = events.find((e) => pick(e, "toStatus") === "submitted");
  const submittedAt = date(pick(submittedEvent, "createdAt")) ?? date(pick(v, "submittedAt", "createdAt"));
  const tier = str(pick(v, "trustTier", "tier"), "listed") as Tier;
  const suspended = !!pick(v, "suspendedAt");

  const docs: VerificationDoc[] = (pick<Obj[]>(v, "documents") ?? []).filter(Boolean).map((d) => ({
    docId: str(pick(d, "id")) || undefined,
    kind: DOC_KIND[str(pick(d, "kind"))] ?? humanize(str(pick(d, "kind"), "Document")),
    title: name,
    lines: docLines(d),
  }));

  return {
    id,
    vendorId: id,
    stage,
    vendor: name,
    city: str(pick(v, "city.name"), "—"),
    category: str(pick(v, "category.name"), "—"),
    ...sla(stage, submittedAt),
    flag: suspended ? `Suspended${pick(v, "suspendedReason") ? `: ${pick(v, "suspendedReason")}` : ""}` : undefined,
    status: STAGE_LABEL[stage] ?? (humanize(stage) as VerificationStatus),
    submittedBy: str(pick(v, "owner.profile.displayName", "owner.displayName", "owner.email"), "the vendor"),
    currentTier: TIERS.includes(tier) ? tier : "listed",
    commissionBps: commissionOf(v),
    docs: docs.length
      ? docs
      : [{ kind: "No documents", title: name, lines: ["This vendor hasn't uploaded verification documents yet."] }],
  };
}

/** Pending queue = submitted + under review + needs more info (the API filters one status at a time). */
export async function getVerificationQueue(): Promise<Paged<Verification>> {
  const stages: Stage[] = ["submitted", "under_review", "needs_more_info"];
  const pages = await Promise.all(
    stages.map((status) =>
      api<unknown>("/api/admin/vendors", { auth: "required", query: { status, page: 1, pageSize: MAX_PAGE } }).then((r) =>
        paged(r, toVerification),
      ),
    ),
  );
  const items = pages.flatMap((p) => p.items).sort((a, b) => a.slaMinutes - b.slaMinutes);
  return { items, total: pages.reduce((n, p) => n + p.total, 0), page: 1, pageSize: items.length };
}

export async function getVerification(vendorId: string): Promise<Verification> {
  return toVerification(await api<Obj>(`/api/admin/vendors/${encodeURIComponent(vendorId)}`, { auth: "required" }));
}

function commissionOf(v: Obj): number | null {
  const bps = pick(v, "commissionBps");
  return typeof bps === "number" && Number.isInteger(bps) ? bps : null;
}

/** All approved vendors with their commission; vendors without one are not live. */
export async function getVendorCommissions(): Promise<VendorCommissionRow[]> {
  const rows: VendorCommissionRow[] = [];
  for (let page = 1; page <= 20; page++) {
    const r = await getVendorsByStatus("approved", page, MAX_PAGE);
    for (const v of r.items) {
      const id = str(pick(v, "id"));
      if (!id) continue;
      rows.push({
        vendorId: id,
        vendor: str(pick(v, "businessName"), "Unnamed vendor"),
        city: str(pick(v, "city.name"), "—"),
        category: str(pick(v, "category.name"), "—"),
        commissionBps: commissionOf(v),
        suspended: !!pick(v, "suspendedAt"),
      });
    }
    if (page * MAX_PAGE >= r.total || r.items.length === 0) break;
  }
  return rows;
}

/** Vendors by verification status (used for dashboard totals). */
export async function getVendorsByStatus(status: Stage, page = 1, pageSize = MAX_PAGE): Promise<Paged<Obj>> {
  const r = await api<unknown>("/api/admin/vendors", { auth: "required", query: { status, page, pageSize } });
  return paged(r, (x) => x);
}

/* ------------------------------------------------------------------ */
/* Dashboard                                                           */
/* ------------------------------------------------------------------ */

export type DashboardData = {
  activeVendors: number;
  openVerifications: number;
  supplyByCity: { city: string; vendors: number; lead: string; leadCount: number }[];
};

/** Everything the admin API can tell us for the overview; bookings / events / requests have no admin endpoint. */
export async function getDashboard(): Promise<DashboardData> {
  const [approved, submitted, review, info] = await Promise.all([
    getVendorsByStatus("approved", 1, MAX_PAGE),
    getVendorsByStatus("submitted", 1, 1),
    getVendorsByStatus("under_review", 1, 1),
    getVendorsByStatus("needs_more_info", 1, 1),
  ]);

  // Supply by city from approved vendors (first pages only; capped so the dashboard stays fast).
  const vendors = [...approved.items];
  const pagesNeeded = Math.min(5, Math.ceil(approved.total / MAX_PAGE));
  for (let p = 2; p <= pagesNeeded; p++) vendors.push(...(await getVendorsByStatus("approved", p, MAX_PAGE)).items);

  const byCity = new Map<string, Map<string, number>>();
  for (const v of vendors) {
    if (pick(v, "suspendedAt")) continue;
    const city = str(pick(v, "city.name"), "Unknown city");
    const cat = str(pick(v, "category.name"), "Other");
    const m = byCity.get(city) ?? new Map<string, number>();
    m.set(cat, (m.get(cat) ?? 0) + 1);
    byCity.set(city, m);
  }
  const supplyByCity = [...byCity.entries()]
    .map(([city, cats]) => {
      const [lead, leadCount] = [...cats.entries()].sort((a, b) => b[1] - a[1])[0] ?? ["—", 0];
      return { city, vendors: [...cats.values()].reduce((a, b) => a + b, 0), lead: `${lead} leads`, leadCount };
    })
    .sort((a, b) => b.vendors - a.vendors)
    .slice(0, 6);

  return {
    activeVendors: approved.total,
    openVerifications: submitted.total + review.total + info.total,
    supplyByCity,
  };
}

/* ------------------------------------------------------------------ */
/* People                                                              */
/* ------------------------------------------------------------------ */

const ACCOUNT_STATUS: Record<string, Account["status"]> = { active: "Active", suspended: "Suspended", deleted: "Deleted" };

export function toAccount(u: Obj): Account {
  const id = str(pick(u, "id"));
  if (!id) throw new Error("User is missing id");
  const roles = (pick<unknown[]>(u, "roles") ?? []).map((r) => (typeof r === "string" ? r : str(pick(r, "role"))));
  const type: Account["type"] = roles.includes("super_admin") || roles.includes("reviewer")
    ? "Admin"
    : roles.includes("vendor")
      ? "Vendor"
      : pick(u, "company", "companyId")
        ? "Company"
        : "Customer";
  const email = str(pick(u, "email"));
  return {
    id,
    name: str(pick(u, "profile.displayName", "displayName"), email || shortId(id)),
    email: email || undefined,
    type,
    city: str(pick(u, "city.name", "profile.city"), "—"),
    status: ACCOUNT_STATUS[str(pick(u, "status"), "active")] ?? "Active",
  };
}

export async function getUsers(opts: { q?: string; page?: number; pageSize?: number } = {}): Promise<Paged<Account>> {
  const page = opts.page ?? 1;
  const r = await api<unknown>("/api/admin/users", {
    auth: "required",
    query: { q: opts.q, page, pageSize: opts.pageSize ?? 20 },
  });
  return paged(r, toAccount, page);
}

/* ------------------------------------------------------------------ */
/* Disputes                                                            */
/* ------------------------------------------------------------------ */

const DISPUTE_STATUS: Record<string, Dispute["status"]> = {
  open: "Needs review",
  under_review: "Under review",
  resolved: "Resolved",
  rejected: "Rejected",
};

export function toDispute(d: Obj): Dispute {
  const id = str(pick(d, "id"));
  if (!id) throw new Error("Dispute is missing id");
  const bookingId = str(pick(d, "bookingId", "booking.id"));
  const advanceMinor = pick<string | number>(d, "booking.depositAmount", "booking.agreedAmount");
  return {
    id,
    bookingId: bookingId || undefined,
    event: str(pick(d, "booking.event.name", "booking.eventSession.event.name", "booking.eventName"), `Booking #${shortId(bookingId)}`),
    vendor: str(pick(d, "booking.vendor.businessName", "vendor.businessName"), "—"),
    city: str(pick(d, "booking.vendor.city.name", "booking.city.name"), "—"),
    advance: advanceMinor === undefined ? null : rupees(advanceMinor),
    status: DISPUTE_STATUS[str(pick(d, "status"), "open")] ?? "Needs review",
    customerIssue: str(pick(d, "reason"), "No reason recorded."),
    vendorReply: str(pick(d, "vendorReply", "response"), "No vendor reply recorded."),
    evidence: str(pick(d, "evidence"), "No evidence attached through the API."),
    resolution: (pick<string>(d, "resolution") ?? null) as string | null,
  };
}

export async function getDisputes(opts: { status?: string; page?: number; pageSize?: number } = {}): Promise<Paged<Dispute>> {
  const page = opts.page ?? 1;
  const r = await api<unknown>("/api/admin/disputes", {
    auth: "required",
    query: { status: opts.status, page, pageSize: opts.pageSize ?? MAX_PAGE },
  });
  return paged(r, toDispute, page);
}

/** There is no GET /api/admin/disputes/:id yet, so scan the queue (newest first, capped). */
export async function getDispute(id: string): Promise<Dispute> {
  if (!isUuid(id)) throw new ApiError(400, "Invalid dispute id.");
  for (let page = 1; page <= 10; page++) {
    const res = await getDisputes({ page, pageSize: MAX_PAGE });
    const hit = res.items.find((d) => d.id === id);
    if (hit) return hit;
    if (page * MAX_PAGE >= res.total) break;
  }
  throw new ApiError(404, "Dispute not found.");
}

export type RefundTarget = { paymentId: string; refundableMinor: number; advance: number };

/**
 * The payment a dispute refund would go to. `GET /api/payments/booking/:id` is participant-only today,
 * so admins usually get 403 here: then refunds are unavailable and the UI says so.
 */
export async function getRefundTarget(bookingId: string): Promise<RefundTarget | null> {
  try {
    const payments = listOf<Obj>(await api<unknown>(`/api/payments/booking/${encodeURIComponent(bookingId)}`, { auth: "required" }));
    const paid = payments
      .filter((p) => ["succeeded", "refunded"].includes(str(pick(p, "status"))) && str(pick(p, "kind")) !== "refund")
      .sort((a, b) => (str(pick(a, "kind")) === "deposit" ? -1 : 0) - (str(pick(b, "kind")) === "deposit" ? -1 : 0))[0];
    if (!paid) return null;
    const amount = Number(pick(paid, "amount") ?? 0);
    const refunded = (pick<Obj[]>(paid, "refunds") ?? [])
      .filter((r) => pick(r, "status") === "succeeded")
      .reduce((n, r) => n + Number(pick(r, "amount") ?? 0), 0);
    const refundableMinor = Math.max(0, amount - refunded);
    return { paymentId: str(pick(paid, "id")), refundableMinor, advance: rupees(refundableMinor) };
  } catch (err) {
    if (err instanceof ApiError && !err.isNetwork) return null;
    throw err;
  }
}

/* ------------------------------------------------------------------ */
/* Reviews                                                             */
/* ------------------------------------------------------------------ */

const REVIEW_STATUS: Record<string, FlaggedReview["status"]> = { pending: "Pending", published: "Published", rejected: "Rejected" };

export function toFlaggedReview(r: Obj): FlaggedReview {
  const id = str(pick(r, "id"));
  if (!id) throw new Error("Review is missing id");
  const text = str(pick(r, "text", "body"));
  const reason = str(pick(r, "flagReason", "reason"), text ? (text.length > 70 ? `${text.slice(0, 67).trimEnd()}…` : text) : "Rating only, no text");
  return {
    id,
    vendor: str(pick(r, "vendor.businessName", "vendorName"), "—"),
    rating: Number(pick(r, "rating") ?? 0),
    reason,
    status: REVIEW_STATUS[str(pick(r, "moderationStatus", "status"), "pending")] ?? "Pending",
  };
}

export async function getReviewsForModeration(opts: { status?: string; page?: number } = {}): Promise<Paged<FlaggedReview>> {
  const page = opts.page ?? 1;
  const r = await api<unknown>("/api/admin/reviews", {
    auth: "required",
    query: { status: opts.status ?? "pending", page, pageSize: MAX_PAGE },
  });
  return paged(r, toFlaggedReview, page);
}

/* ------------------------------------------------------------------ */
/* Audit log                                                           */
/* ------------------------------------------------------------------ */

export type AuditEntry = { id: string; actor: string; action: string; target: string; time: string };

const AUDIT_ACTIONS: Record<string, string> = {
  "vendor.start_review": "Started verification review",
  "vendor.approve": "Approved vendor",
  "vendor.reject": "Rejected vendor",
  "vendor.needs_more_info": "Requested more information",
  "vendor.suspended": "Suspended vendor",
  "vendor.unsuspended": "Reinstated vendor",
  "review.publish": "Kept review",
  "review.reject": "Hid review",
  "dispute.resolved": "Resolved dispute",
  "dispute.rejected": "Closed dispute",
  "dispute.under_review": "Requested evidence",
  "dispute.update": "Updated dispute",
  "city.upsert": "Saved city",
  "category.upsert": "Saved category",
  "event_type.upsert": "Saved event type",
  "category_field.upsert": "Saved category field",
  "platform_setting.update": "Updated platform setting",
};

const TARGET_LABEL: Record<string, string> = {
  vendor: "Vendor",
  review: "Review",
  dispute: "Dispute",
  city: "City",
  vendor_category: "Category",
  event_type: "Event type",
  category_field_definition: "Category field",
  platform_setting: "Setting",
  payment: "Payment",
  refund: "Refund",
  booking: "Booking",
};

export function toAuditEntry(l: Obj): AuditEntry {
  const id = str(pick(l, "id"));
  if (!id) throw new Error("Audit entry is missing id");
  const action = str(pick(l, "action"), "update");
  const targetType = str(pick(l, "targetType", "entityType"), "record");
  const targetId = str(pick(l, "targetId", "entityId"));
  const actorName = str(pick(l, "actor.profile.displayName", "actor.email", "actorName"));
  const actorId = str(pick(l, "actorUserId"));
  return {
    id,
    actor: actorName || (actorId ? `User #${shortId(actorId)}` : "System"),
    action: AUDIT_ACTIONS[action] ?? humanize(action),
    target: `${TARGET_LABEL[targetType] ?? humanize(targetType)}${targetId ? ` #${targetType === "platform_setting" ? targetId : shortId(targetId)}` : ""}`,
    time: pkTime(pick(l, "createdAt")),
  };
}

export async function getAuditLog(page = 1, pageSize = 20): Promise<Paged<AuditEntry>> {
  const r = await api<unknown>("/api/admin/audit-logs", { auth: "required", query: { page, pageSize } });
  return paged(r, toAuditEntry, page);
}

/* ------------------------------------------------------------------ */
/* Catalog                                                             */
/* ------------------------------------------------------------------ */

export type CatalogEntry = { id: string; slug: string; name: string; region?: string | null; launched: boolean };
export type Catalog = {
  categories: CatalogEntry[];
  cities: CatalogEntry[];
  eventTypes: CatalogEntry[];
};

function toEntry(x: Obj): CatalogEntry {
  const id = str(pick(x, "id"));
  const name = str(pick(x, "name"));
  if (!id || !name) throw new Error("Catalog entry is missing id or name");
  return {
    id,
    slug: str(pick(x, "slug", "code")),
    name,
    region: (pick<string>(x, "region") ?? null) as string | null,
    launched: !!pick(x, "isLaunchEnabled"),
  };
}

export async function getCatalog(): Promise<Catalog> {
  const [categories, cities, eventTypes] = await Promise.all([
    api<unknown>("/api/config/categories", { auth: "optional" }),
    api<unknown>("/api/config/cities", { auth: "optional" }),
    api<unknown>("/api/config/event-types", { auth: "optional" }),
  ]);
  return {
    categories: listOf<Obj>(categories).map(toEntry),
    cities: listOf<Obj>(cities).map(toEntry),
    eventTypes: listOf<Obj>(eventTypes).map(toEntry),
  };
}

/* ------------------------------------------------------------------ */
/* Notifications (the signed-in admin's own)                           */
/* ------------------------------------------------------------------ */

export type AdminNotification = { id: string; unread: boolean; title: string; body: string; time: string; href: string };

const NOTIFICATION_TITLE: Record<string, string> = {
  "vendor.submitted": "New verification application",
  "dispute.opened": "New dispute opened",
  "dispute.updated": "Dispute updated",
  "review.created": "New review to moderate",
  "payment.refunded": "Refund issued",
};

export function toNotification(n: Obj): AdminNotification {
  const id = str(pick(n, "id"));
  if (!id) throw new Error("Notification is missing id");
  const type = str(pick(n, "type"), "notification");
  const payload = (pick<Obj>(n, "payload") ?? {}) as Obj;
  const vendorId = str(pick(payload, "vendorId"));
  const disputeId = str(pick(payload, "disputeId"));
  const href = disputeId
    ? `/admin/bookings/${disputeId}`
    : vendorId
      ? `/admin/verification/${vendorId}`
      : type.startsWith("review")
        ? "/admin/reviews"
        : "/admin/notifications";
  const ref = disputeId ? `Dispute #${shortId(disputeId)}` : vendorId ? `Vendor #${shortId(vendorId)}` : "";
  const status = str(pick(payload, "status"));
  return {
    id,
    unread: !pick(n, "readAt"),
    title: str(pick(payload, "title"), NOTIFICATION_TITLE[type] ?? humanize(type)),
    body: str(pick(payload, "body"), [ref, status && humanize(status)].filter(Boolean).join(" · ")),
    time: relativeDay(pick(n, "createdAt")),
    href,
  };
}

export async function getNotifications(): Promise<{ items: AdminNotification[]; total: number }> {
  const r = await api<unknown>("/api/notifications", { auth: "required", query: { page: 1, pageSize: 50 } });
  const p = paged(r, toNotification);
  return { items: p.items, total: p.total };
}

/** Money settings a super admin controls: advance percent and full-management fee. */
export type MoneySettings = { advancePercent: number | null; managementFeeMinor: number | null };

export async function getMoneySettings(): Promise<MoneySettings> {
  const rows = listOf<Obj>(await api<unknown>("/api/admin/settings", { auth: "required" }));
  const value = (key: string) => {
    const v = pick(rows.find((r) => pick(r, "key") === key), "value");
    return typeof v === "number" && Number.isFinite(v) ? v : null;
  };
  return { advancePercent: value("protected_advance_percent"), managementFeeMinor: value("management_fee_minor") };
}
