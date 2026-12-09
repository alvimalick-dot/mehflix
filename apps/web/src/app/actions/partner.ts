"use server";

/**
 * Partner (vendor) workspace mutations. Every call goes server → API with the session token;
 * the browser only ever receives signed storage upload URLs, never the access token.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { api, ApiError, describeApiError } from "@/lib/api/client";
import { pick } from "@/lib/api/load";

type DayRange = { id: string; from: string; to: string; label: string };

export type PartnerState = { error?: string; info?: string };

type Raw = Record<string, unknown>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Upload limits enforced by the API (documentUploadIntentSchema and the media upload-url route). */
const DOC_KINDS = ["id", "business_reg", "utility_bill", "photos", "link", "other"] as const;
const DOC_MIMES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const DOC_MAX_BYTES = 10 * 1024 * 1024;
const MEDIA_MIMES = ["image/jpeg", "image/png", "image/webp", "video/mp4"];

function field(form: FormData, name: string) {
  const v = form.get(name);
  return typeof v === "string" ? v.trim() : "";
}

/** "321 555 0182", "0321…", "+92…" → "+923215550182" (the API accepts +digits, 8–15). */
function toE164(raw: string): string {
  const digits = raw.replace(/[^\d+]/g, "");
  if (!digits) return "";
  if (digits.startsWith("+")) return digits;
  if (digits.startsWith("92")) return `+${digits}`;
  if (digits.startsWith("0")) return `+92${digits.slice(1)}`;
  return `+92${digits}`;
}

/** Rupees typed as "180,000" → paisa. */
const toMinor = (rupees: string) => {
  const parsed = Number(rupees.replace(/,/g, "").trim());
  return Number.isFinite(parsed) ? Math.round(parsed * 100) : Number.NaN;
};

/**
 * Some API write endpoints return raw Prisma rows containing BigInt money fields; Express can't
 * serialise them and answers 500 *after* the write succeeded. Treat that specific error as success.
 */
const isBigIntBug = (err: unknown) => err instanceof ApiError && err.status === 500 && /serialize a BigInt/i.test(err.message);

async function send<T = unknown>(path: string, method: "POST" | "PATCH" | "DELETE", body?: unknown): Promise<T | undefined> {
  try {
    return await api<T>(path, { method, body, auth: "required" });
  } catch (err) {
    if (isBigIntBug(err)) return undefined;
    throw err;
  }
}

const refreshPartner = () => revalidatePath("/partner", "layout");

function badId(id: string | null | undefined): PartnerState | null {
  return id && UUID.test(id) ? null : { error: "This item could not be found." };
}

/* ------------------------------------------------------------------ */
/* Onboarding                                                          */
/* ------------------------------------------------------------------ */

export type DraftResult = PartnerState & { vendorId?: string };

function hasFieldError(err: unknown, key: string) {
  return err instanceof ApiError && err.status === 400 && Boolean((err.details as { fieldErrors?: Raw } | undefined)?.fieldErrors?.[key]);
}

/** Create the vendor draft (POST /api/vendors) or update the existing one (PATCH). */
export async function saveVendorDraft(vendorId: string | null, form: FormData): Promise<DraftResult> {
  const phone = toE164(field(form, "phone"));
  const subtypeSlug = field(form, "subtype");
  const base = {
    categorySlug: field(form, "category"),
    citySlug: field(form, "city"),
    businessName: field(form, "name"),
    ...(phone && { phone }),
    fields: {
      serviceRadius: field(form, "radius") || undefined,
      capacityNotes: field(form, "capacity") || undefined,
    },
  };
  if (base.businessName.length < 2) return { error: "Enter your business name." };
  if (!base.categorySlug || !base.citySlug) return { error: "Choose a category and a service city." };

  const write = async (body: Raw): Promise<string | undefined> => {
    if (vendorId) {
      await send(`/api/vendors/${vendorId}`, "PATCH", body);
      return vendorId;
    }
    const res = await send<Raw>("/api/vendors", "POST", body);
    return pick<string>(res, "id", "data.id", "vendor.id");
  };

  try {
    let id: string | undefined;
    try {
      id = await write({ ...base, ...(subtypeSlug && { subtypeSlug }) });
    } catch (err) {
      // The API's slug validator rejects snake_case subtype slugs (e.g. "pa_system"); save without the subtype.
      if (!subtypeSlug || !hasFieldError(err, "subtypeSlug")) throw err;
      id = await write(base);
    }
    if (!id) {
      const me = await api<Raw>("/api/vendors/me/profile", { auth: "required" });
      id = pick<string>(me, "id", "data.id");
    }
    refreshPartner();
    return { vendorId: id };
  } catch (err) {
    if (err instanceof ApiError && err.status === 403 && !vendorId) {
      return {
        error:
          "This account is registered as a customer, so it can’t create a vendor listing. Create an account with “Supplying events” selected (phone-code sign-in always creates customer accounts).",
      };
    }
    if (err instanceof ApiError && err.status === 409 && !vendorId) {
      // A draft already exists: update it instead.
      try {
        const me = await api<Raw>("/api/vendors/me/profile", { auth: "required" });
        const existing = pick<string>(me, "id", "data.id");
        if (existing) return saveVendorDraft(existing, form);
      } catch {
        /* fall through to the original error */
      }
    }
    if (hasFieldError(err, "categorySlug")) {
      return { error: "The API can’t save this category yet (its slug isn’t accepted). Choose another category or try again later." };
    }
    return { error: describeApiError(err) };
  }
}

/** Ask the API for a signed upload URL for one verification document; the browser then PUTs the file to it. */
export async function requestDocumentUpload(
  vendorId: string,
  input: { kind: string; mime: string; sizeBytes: number },
): Promise<PartnerState & { uploadUrl?: string; docId?: string }> {
  const demo = badId(vendorId);
  if (demo) return demo;
  if (!DOC_KINDS.includes(input.kind as (typeof DOC_KINDS)[number])) return { error: "Unknown document type." };
  if (!DOC_MIMES.includes(input.mime)) return { error: "Upload a PDF, JPG, PNG or WebP file." };
  if (!(input.sizeBytes > 0 && input.sizeBytes <= DOC_MAX_BYTES)) return { error: "Files must be 10 MB or smaller." };
  try {
    const res = await api<Raw>(`/api/vendors/${vendorId}/documents/upload-intent`, {
      method: "POST",
      auth: "required",
      body: { kind: input.kind, mime: input.mime, sizeBytes: input.sizeBytes },
    });
    const uploadUrl = pick<string>(res, "uploadUrl", "signedUrl", "url");
    if (!uploadUrl) return { error: "The upload link was missing. Try again." };
    return { uploadUrl, docId: pick<string>(res, "docId", "id") };
  } catch (err) {
    return { error: describeApiError(err) };
  }
}

export async function submitForVerification(vendorId: string): Promise<PartnerState> {
  const demo = badId(vendorId);
  if (demo) return demo;
  try {
    await send(`/api/vendors/${vendorId}/submit`, "POST");
  } catch (err) {
    return { error: describeApiError(err) };
  }
  refreshPartner();
  redirect("/partner/verification");
}

/* ------------------------------------------------------------------ */
/* Listing: profile, packages, media                                   */
/* ------------------------------------------------------------------ */

export async function updateListing(_prev: PartnerState, form: FormData): Promise<PartnerState> {
  const vendorId = field(form, "vendorId");
  const demo = badId(vendorId);
  if (demo) return demo;
  const businessName = field(form, "displayName");
  if (businessName.length < 2) return { error: "Enter a display name." };
  try {
    // PATCH replaces `fields` wholesale, so merge with what is stored.
    const me = await api<Raw>("/api/vendors/me/profile", { auth: "required" });
    const stored = pick<Raw>(me, "fields", "data.fields") ?? {};
    await send(`/api/vendors/${vendorId}`, "PATCH", {
      businessName,
      description: field(form, "description") || null,
      fields: {
        ...stored,
        serviceCities: field(form, "cities") || undefined,
        offers: field(form, "offers") || undefined,
      },
    });
  } catch (err) {
    return { error: describeApiError(err) };
  }
  refreshPartner();
  return { info: "Listing changes saved" };
}

export async function savePackage(_prev: PartnerState, form: FormData): Promise<PartnerState> {
  const vendorId = field(form, "vendorId");
  const demo = badId(vendorId);
  if (demo) return demo;
  const packageId = field(form, "packageId");
  const name = field(form, "package");
  if (name.length < 2) return { error: "Enter a package name." };
  const pricingMode = field(form, "pricingMode");
  if (!["fixed", "starting_from", "range", "on_request"].includes(pricingMode)) {
    return { error: "Choose an available pricing mode for this category." };
  }
  const rawMin = field(form, "priceMin");
  const rawMax = field(form, "priceMax");
  if (pricingMode !== "on_request" && !rawMin) return { error: "Enter a package price." };
  if (pricingMode === "range" && !rawMax) return { error: "Enter the maximum package price." };
  const priceAmount = toMinor(rawMin);
  const priceMaxAmount = toMinor(rawMax);
  if (pricingMode !== "on_request" && !Number.isSafeInteger(priceAmount)) return { error: "Enter a valid minimum price." };
  if (pricingMode === "range" && !Number.isSafeInteger(priceMaxAmount)) return { error: "Enter a valid maximum price." };
  const priceUnit = field(form, "priceUnit") || "per_event";
  if (!["per_event", "per_head", "per_dish", "per_day"].includes(priceUnit)) return { error: "Choose a valid price unit." };
  if (pricingMode === "range" && priceAmount > priceMaxAmount) return { error: "The maximum price must be at least the minimum." };
  const body = {
    name,
    description: field(form, "included") || undefined,
    pricingMode,
    ...(pricingMode !== "on_request" && { priceAmount }),
    ...(pricingMode === "range" && { priceMaxAmount }),
    ...(pricingMode !== "on_request" && { priceUnit }),
  };
  try {
    if (packageId && UUID.test(packageId)) await send(`/api/vendors/${vendorId}/packages/${packageId}`, "PATCH", body);
    else await send(`/api/vendors/${vendorId}/packages`, "POST", body);
  } catch (err) {
    return { error: describeApiError(err) };
  }
  refreshPartner();
  return { info: "Package saved" };
}

export async function deletePackage(_prev: PartnerState, form: FormData): Promise<PartnerState> {
  const vendorId = field(form, "vendorId");
  const packageId = field(form, "packageId");
  const demo = badId(vendorId) ?? badId(packageId);
  if (demo) return demo;
  try {
    await send(`/api/vendors/${vendorId}/packages/${packageId}`, "DELETE");
  } catch (err) {
    return { error: describeApiError(err) };
  }
  refreshPartner();
  return { info: "Package deleted" };
}

export async function requestMediaUpload(vendorId: string, mime: string): Promise<PartnerState & { uploadUrl?: string; path?: string }> {
  const demo = badId(vendorId);
  if (demo) return demo;
  if (!MEDIA_MIMES.includes(mime)) return { error: "Upload JPG, PNG or WebP photos, or an MP4 video." };
  try {
    const res = await api<Raw>(`/api/vendors/${vendorId}/media/upload-url`, { method: "POST", auth: "required", body: { mime } });
    const uploadUrl = pick<string>(res, "uploadUrl", "signedUrl", "url");
    const path = pick<string>(res, "path", "storagePath");
    if (!uploadUrl || !path) return { error: "The upload link was missing. Try again." };
    return { uploadUrl, path };
  } catch (err) {
    return { error: describeApiError(err) };
  }
}

/** Register a file the browser already uploaded to its signed URL. */
export async function registerMedia(vendorId: string, storagePath: string, kind: "gallery" | "cover" | "video"): Promise<PartnerState> {
  const demo = badId(vendorId);
  if (demo) return demo;
  if (!storagePath.startsWith(`${vendorId}/`)) return { error: "That upload doesn’t belong to this listing." };
  try {
    await send(`/api/vendors/${vendorId}/media`, "POST", { storagePath, kind });
  } catch (err) {
    return { error: describeApiError(err) };
  }
  refreshPartner();
  return {};
}

export async function removeMedia(vendorId: string, mediaId: string): Promise<PartnerState> {
  const demo = badId(vendorId) ?? badId(mediaId);
  if (demo) return demo;
  try {
    await send(`/api/vendors/${vendorId}/media/${mediaId}`, "DELETE");
  } catch (err) {
    return { error: describeApiError(err) };
  }
  refreshPartner();
  return { info: "Photo removed" };
}

/* ------------------------------------------------------------------ */
/* Availability                                                        */
/* ------------------------------------------------------------------ */

/** Block whole days (Pakistan time), inclusive. */
export async function addBlackout(vendorId: string, from: string, to: string, note: string): Promise<PartnerState & { block?: DayRange }> {
  const demo = badId(vendorId);
  if (demo) return demo;
  if (!DAY.test(from) || !DAY.test(to)) return { error: "Choose valid dates." };
  const [a, b] = from <= to ? [from, to] : [to, from];
  const startAt = new Date(`${a}T00:00:00+05:00`);
  const endAt = new Date(new Date(`${b}T00:00:00+05:00`).getTime() + 86_400_000);
  try {
    const res = await send<Raw>(`/api/vendors/${vendorId}/availability`, "POST", {
      kind: "blackout",
      startAt: startAt.toISOString(),
      endAt: endAt.toISOString(),
      timezone: "Asia/Karachi",
      note: note || undefined,
    });
    refreshPartner();
    const id = pick<string>(res, "id", "data.id");
    return { block: { id: id ?? `new-${a}`, from: a, to: b, label: note || "Unavailable" } };
  } catch (err) {
    return { error: describeApiError(err) };
  }
}

export async function removeAvailability(vendorId: string, availId: string): Promise<PartnerState> {
  const demo = badId(vendorId) ?? badId(availId);
  if (demo) return demo;
  try {
    await send(`/api/vendors/${vendorId}/availability/${availId}`, "DELETE");
  } catch (err) {
    return { error: describeApiError(err) };
  }
  refreshPartner();
  return {};
}

export async function respondToManagedRequest(_prev: PartnerState, form: FormData): Promise<PartnerState> {
  const itemId = field(form, "itemId");
  if (!UUID.test(itemId)) return { error: "This request could not be found." };
  const available = field(form, "available");
  if (available !== "true" && available !== "false") return { error: "Choose whether you are available." };
  const rawPrice = field(form, "price");
  const price = rawPrice ? Number(rawPrice.replace(/,/g, "").trim()) : undefined;
  if (available === "false" && price !== undefined) return { error: "Leave the price blank when you are not available." };
  if (price !== undefined && (!Number.isFinite(price) || price < 0 || price > Number.MAX_SAFE_INTEGER / 100)) {
    return { error: "Enter a valid vendor cost." };
  }
  try {
    await api(`/api/vendor/requests/${itemId}/respond`, {
      method: "POST",
      auth: "required",
      body: {
        available: available === "true",
        ...(price === undefined ? {} : { priceMinor: Math.round(price * 100) }),
        ...(field(form, "note") ? { note: field(form, "note") } : {}),
      },
    });
  } catch (err) {
    return { error: describeApiError(err) };
  }
  revalidatePath("/partner", "layout");
  return { info: "Your response was sent to the Mehflix team." };
}

/* ------------------------------------------------------------------ */
/* Notifications                                                       */
/* ------------------------------------------------------------------ */

export async function markAllNotificationsRead(): Promise<void> {
  try {
    await send("/api/notifications/read-all", "POST");
  } catch {
    /* the list simply stays unread */
  }
  revalidatePath("/partner/notifications");
}

/** Mark one notification read, then follow its link. */
export async function openNotification(form: FormData): Promise<void> {
  const id = field(form, "id");
  const href = field(form, "href");
  if (UUID.test(id)) {
    try {
      await send(`/api/notifications/${id}/read`, "POST");
    } catch {
      /* still follow the link */
    }
    revalidatePath("/partner/notifications");
  }
  redirect(href.startsWith("/partner") && !href.startsWith("//") ? href : "/partner");
}
