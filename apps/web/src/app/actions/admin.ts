"use server";

/**
 * Marketplace admin mutations. Every one of these is consequential: the client keeps a confirmation
 * dialog in front of them, and the API re-checks roles (reviewer / super_admin) and records the audit log.
 */
import { revalidatePath } from "next/cache";
import { api, ApiError, describeApiError } from "@/lib/api/client";
import { getVerifiedSessionUser } from "@/lib/api/session";

export type AdminActionState = { error?: string; info?: string; done?: boolean };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function explain(err: unknown, superAdminOnly = false): string {
  if (err instanceof ApiError && err.status === 401) return "Your session has expired. Sign in again to continue.";
  if (err instanceof ApiError && err.status === 403) {
    return superAdminOnly
      ? "Needs super admin: only super admins can change this."
      : "Your account needs the reviewer or super admin role to do this.";
  }
  return describeApiError(err);
}

function field(form: FormData, name: string) {
  const v = form.get(name);
  return typeof v === "string" ? v.trim() : "";
}

const snake = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);

/** Canned reason label → stable reason code for the API ("Document expired" → "document_expired"). */
const reasonCode = (label: string) => snake(label).slice(0, 80);

/* ------------------------------------------------------------------ */
/* Vendor verification                                                 */
/* ------------------------------------------------------------------ */

export type ReviewInput = {
  vendorId: string;
  action: "start_review" | "approve" | "reject" | "needs_more_info";
  reason?: string;
  note?: string;
};

export async function reviewVendor(_prev: AdminActionState, input: ReviewInput): Promise<AdminActionState> {
  if (!UUID.test(input.vendorId)) return { error: "This application isn't in the live queue." };
  const note = input.note?.trim() || undefined;
  const body: Record<string, string> = { action: input.action };
  if (input.action === "reject") {
    if (!input.reason) return { error: "Choose a rejection reason." };
    body.reasonCode = reasonCode(input.reason);
    body.reasonText = note ?? input.reason;
  }
  if (input.action === "needs_more_info") {
    const text = note ?? input.reason;
    if (!text) return { error: "Explain what additional information is required." };
    body.reasonText = text.slice(0, 1000);
    if (input.reason) body.reasonCode = reasonCode(input.reason);
  }
  try {
    await api(`/api/admin/vendors/${input.vendorId}/review`, { method: "POST", auth: "required", body });
  } catch (err) {
    if (err instanceof ApiError && err.status === 422) {
      return { error: `${err.message} Refresh the page to see the application's current status.` };
    }
    return { error: explain(err) };
  }
  revalidatePath("/admin/verification");
  revalidatePath(`/admin/verification/${input.vendorId}`);
  revalidatePath("/admin");
  return { done: true };
}

/* ------------------------------------------------------------------ */
/* Reviews (bulk, from the table)                                      */
/* ------------------------------------------------------------------ */

async function each(ids: string[], run: (id: string) => Promise<unknown>): Promise<{ ok: number; error?: string }> {
  const valid = ids.filter((id) => UUID.test(id));
  if (!valid.length) return { ok: 0, error: "None of the selected rows are live records." };
  let ok = 0;
  let error: string | undefined;
  for (const id of valid) {
    try {
      await run(id);
      ok++;
    } catch (err) {
      error ??= explain(err);
    }
  }
  return { ok, error };
}

export async function moderateReviews(action: "publish" | "reject", ids: string[]): Promise<AdminActionState> {
  const res = await each(ids, (id) => api(`/api/admin/reviews/${id}/moderate`, { method: "POST", auth: "required", body: { action } }));
  revalidatePath("/admin/reviews");
  if (res.error) return { error: res.ok ? `${res.ok} updated; then: ${res.error}` : res.error };
  return { info: `${action === "publish" ? "Kept" : "Hidden from vendor pages"}: ${res.ok} review${res.ok === 1 ? "" : "s"}. Recorded in the audit log.` };
}

/* ------------------------------------------------------------------ */
/* Disputes                                                            */
/* ------------------------------------------------------------------ */

type DisputePatch = { status?: "open" | "under_review" | "resolved" | "rejected"; resolution?: string; assignedTo?: string | null };

async function patchDispute(id: string, body: DisputePatch) {
  return api(`/api/admin/disputes/${id}`, { method: "PATCH", auth: "required", body });
}

function revalidateDisputes(ids: string[]) {
  revalidatePath("/admin/bookings");
  for (const id of ids) revalidatePath(`/admin/bookings/${id}`);
}

export async function assignDisputesToMe(ids: string[]): Promise<AdminActionState> {
  const me = await getVerifiedSessionUser();
  if (!me || !UUID.test(me.id)) return { error: "Sign in again to assign cases to yourself." };
  const res = await each(ids, (id) => patchDispute(id, { assignedTo: me.id }));
  revalidateDisputes(ids);
  if (res.error) return { error: res.ok ? `${res.ok} assigned; then: ${res.error}` : res.error };
  return { info: `Assigned ${res.ok} case${res.ok === 1 ? "" : "s"} to ${me.displayName || "you"}. Recorded in the audit log.` };
}

export async function requestDisputeEvidence(ids: string[]): Promise<AdminActionState> {
  const res = await each(ids, (id) => patchDispute(id, { status: "under_review" }));
  revalidateDisputes(ids);
  if (res.error) return { error: res.ok ? `${res.ok} updated; then: ${res.error}` : res.error };
  return { info: `Evidence requested for ${res.ok} case${res.ok === 1 ? "" : "s"}. Status: Under review.` };
}

export type DisputeInput =
  | { kind: "evidence"; disputeId: string }
  | { kind: "resolve"; disputeId: string; outcome: string; note: string }
  | { kind: "refund"; disputeId: string; paymentId: string; amountMinor: number; note: string };

export async function updateDispute(_prev: AdminActionState, input: DisputeInput): Promise<AdminActionState> {
  if (!UUID.test(input.disputeId)) return { error: "This case isn't in the live queue." };
  try {
    if (input.kind === "evidence") {
      await patchDispute(input.disputeId, { status: "under_review" });
      revalidateDisputes([input.disputeId]);
      return { info: "Evidence requested from both parties. Status: Under review." };
    }

    if (input.kind === "resolve") {
      if (!input.outcome) return { error: "Choose an outcome before resolving the dispute." };
      if (!input.note.trim()) return { error: "Record the reasoning for the audit log." };
      await patchDispute(input.disputeId, {
        status: "resolved",
        resolution: `${input.outcome}: ${input.note.trim()}`.slice(0, 2000),
      });
      revalidateDisputes([input.disputeId]);
      return { done: true, info: `Resolved: ${input.outcome}. Both parties have been notified.` };
    }

    // Refund the protected advance, then close the case with the refund on record.
    if (!UUID.test(input.paymentId)) return { error: "No refundable payment was found for this booking." };
    const amount = Math.floor(input.amountMinor);
    if (!(amount > 0)) return { error: "Nothing left to refund on this payment." };
    await api(`/api/payments/${input.paymentId}/refund`, {
      method: "POST",
      auth: "required",
      body: {
        amount,
        reason: `Dispute ${input.disputeId}${input.note.trim() ? `: ${input.note.trim()}` : ""}`.slice(0, 1000),
        // One full refund per dispute: retries and double-clicks can't refund twice.
        idempotencyKey: `dispute-refund:${input.disputeId}`,
      },
    });
    await patchDispute(input.disputeId, {
      status: "resolved",
      resolution: `Full refund to customer${input.note.trim() ? `: ${input.note.trim()}` : "."}`.slice(0, 2000),
    });
    revalidateDisputes([input.disputeId]);
    return { done: true, info: "Refund approved and the case is resolved. Both parties have been notified." };
  } catch (err) {
    return { error: explain(err) };
  }
}

/* ------------------------------------------------------------------ */
/* Catalog (super_admin only)                                          */
/* ------------------------------------------------------------------ */

function revalidateCatalog() {
  revalidatePath("/admin/catalog");
  revalidatePath("/admin/audit");
}

export async function saveCategory(_prev: AdminActionState, form: FormData): Promise<AdminActionState> {
  const name = field(form, "name");
  if (!name) return { error: "Enter a category name." };
  const slug = snake(name);
  if (!slug) return { error: "Use letters or numbers in the category name." };
  try {
    await api("/api/admin/categories", {
      method: "POST",
      auth: "required",
      body: { slug, name, isActive: true, isLaunchEnabled: true },
    });
  } catch (err) {
    return { error: explain(err, true) };
  }
  revalidateCatalog();
  return { done: true, info: `Added ${name}. Vendors can choose it on their listing.` };
}

export async function enableCity(_prev: AdminActionState, form: FormData): Promise<AdminActionState> {
  const raw = field(form, "city");
  if (!raw) return { error: "Choose or enter a city." };
  // Existing cities arrive as "slug|name|region"; a typed new city is just its name.
  const [slugPart, namePart, regionPart] = raw.includes("|") ? raw.split("|") : [snake(raw).replace(/_/g, "-"), raw, ""];
  const name = namePart || raw;
  try {
    await api("/api/admin/cities", {
      method: "POST",
      auth: "required",
      body: { slug: slugPart, name, ...(regionPart ? { region: regionPart } : {}), isActive: true, isLaunchEnabled: true },
    });
  } catch (err) {
    return { error: explain(err, true) };
  }
  revalidateCatalog();
  return { done: true, info: `Enabled ${name}. Customers can search vendors there.` };
}

export async function saveEventType(_prev: AdminActionState, form: FormData): Promise<AdminActionState> {
  const name = field(form, "name");
  if (!name) return { error: "Enter an event type name." };
  const code = snake(name);
  if (!code) return { error: "Use letters or numbers in the event type name." };
  try {
    await api("/api/admin/event-types", {
      method: "POST",
      auth: "required",
      body: { code, name, isActive: true, isLaunchEnabled: true },
    });
  } catch (err) {
    return { error: explain(err, true) };
  }
  revalidateCatalog();
  return { done: true, info: `Added ${name}. Hosts can choose it when planning an event.` };
}

const FIELD_TYPES: Record<string, "text" | "number" | "boolean" | "select" | "multiselect"> = {
  Text: "text",
  Number: "number",
  "Yes or no": "boolean",
  "Choice list": "select",
  "Multiple choice": "multiselect",
};

export async function saveCategoryField(_prev: AdminActionState, form: FormData): Promise<AdminActionState> {
  const categoryId = field(form, "categoryId");
  const label = field(form, "label");
  const typeLabel = field(form, "type");
  const dataType = FIELD_TYPES[typeLabel];
  if (!UUID.test(categoryId)) return { error: "Choose a category for the field." };
  if (!label) return { error: "Enter a field label." };
  if (!dataType) return { error: `“${typeLabel}” fields aren't supported yet.` };
  const options = field(form, "options")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  if ((dataType === "select" || dataType === "multiselect") && options.length < 2) {
    return { error: "Enter at least two choices, separated by commas." };
  }
  try {
    await api(`/api/admin/categories/${categoryId}/fields`, {
      method: "POST",
      auth: "required",
      body: {
        key: snake(label),
        label,
        dataType,
        isRequired: form.get("isRequired") === "on",
        ...(options.length && (dataType === "select" || dataType === "multiselect") ? { options } : {}),
      },
    });
  } catch (err) {
    return { error: explain(err, true) };
  }
  revalidateCatalog();
  return { done: true, info: `Saved “${label}” (${typeLabel.toLowerCase()}). It appears on vendor listings now.` };
}

/* ------------------------------------------------------------------ */
/* Vendor commission (super admin)                                     */
/* ------------------------------------------------------------------ */

/** Set one vendor's commission. The form sends a percent ("12.5"); the API stores basis points. */
export async function setVendorCommission(_prev: AdminActionState, form: FormData): Promise<AdminActionState> {
  const vendorId = field(form, "vendorId");
  if (!UUID.test(vendorId)) return { error: "This vendor isn't in the live directory." };
  const raw = field(form, "percent");
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(raw)) return { error: "Enter the commission as a percentage, for example 10 or 12.5." };
  const commissionBps = Math.round(Number(raw) * 100);
  if (commissionBps > 10_000) return { error: "A commission can't be more than 100%." };
  try {
    await api(`/api/admin/vendors/${vendorId}/commission`, { method: "PUT", auth: "required", body: { commissionBps } });
  } catch (err) {
    if (err instanceof ApiError && err.status === 422) return { error: err.message };
    return { error: explain(err, true) };
  }
  revalidatePath("/admin/vendors");
  revalidatePath(`/admin/verification/${vendorId}`);
  return { done: true, info: `Commission set to ${raw}%. It applies to proposals sent from now on.` };
}

/* ------------------------------------------------------------------ */
/* Money settings (super admin)                                        */
/* ------------------------------------------------------------------ */

/** Full-management fee, entered in rupees, stored in paisa. */
export async function setManagementFee(_prev: AdminActionState, form: FormData): Promise<AdminActionState> {
  const raw = field(form, "rupees").replace(/,/g, "");
  if (!/^\d{1,9}$/.test(raw)) return { error: "Enter the fee in whole rupees, for example 25000." };
  try {
    await api("/api/admin/settings/management_fee_minor", { method: "PATCH", auth: "required", body: { value: Number(raw) * 100 } });
  } catch (err) {
    if (err instanceof ApiError && (err.status === 400 || err.status === 422)) return { error: err.message };
    return { error: explain(err, true) };
  }
  revalidatePath("/admin/settings");
  return { done: true, info: `Management fee set to Rs ${Number(raw).toLocaleString("en-PK")}. It applies to proposals sent from now on.` };
}

/** Booking amount (advance) percent. The API refuses a value below any vendor's commission. */
export async function setAdvancePercent(_prev: AdminActionState, form: FormData): Promise<AdminActionState> {
  const raw = field(form, "percent");
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(raw) || Number(raw) <= 0 || Number(raw) > 100) return { error: "Enter a percentage above 0 and at most 100." };
  try {
    await api("/api/admin/settings/protected_advance_percent", { method: "PATCH", auth: "required", body: { value: Number(raw) } });
  } catch (err) {
    if (err instanceof ApiError && (err.status === 400 || err.status === 422)) return { error: err.message };
    return { error: explain(err, true) };
  }
  revalidatePath("/admin/settings");
  return { done: true, info: `Booking amount set to ${raw}%.` };
}
