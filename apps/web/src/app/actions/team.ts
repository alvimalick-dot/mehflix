"use server";

import { revalidatePath } from "next/cache";
import { api, describeApiError } from "@/lib/api/client";

export type TeamState = { ok?: boolean; error?: string; info?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const text = (form: FormData, name: string) => {
  const v = form.get(name);
  return typeof v === "string" ? v.trim() : "";
};
/** Rupees typed by a person ("1,50,000") → paisa, or undefined when blank. NaN when not a number. */
const minor = (raw: string) => (raw === "" ? undefined : Number(raw.replace(/[,\s]/g, "")) * 100);

async function send(planId: string, path: string, method: "POST" | "PATCH", body: unknown, done: string): Promise<TeamState> {
  if (!UUID.test(planId)) return { error: "Unknown plan." };
  try {
    await api(`/api/team/plans/${planId}${path}`, { method, auth: "required", body });
  } catch (err) {
    return { error: describeApiError(err) };
  }
  revalidatePath(`/team/plans/${planId}`);
  revalidatePath("/team/plans");
  return { ok: true, info: done };
}

export async function assignPlan(_p: TeamState, form: FormData): Promise<TeamState> {
  const coordinatorId = text(form, "coordinatorId");
  return send(text(form, "planId"), "/assign", "POST", { coordinatorId: UUID.test(coordinatorId) ? coordinatorId : undefined }, "Assigned.");
}

export async function updateItem(_p: TeamState, form: FormData): Promise<TeamState> {
  const itemId = text(form, "itemId");
  if (!UUID.test(itemId)) return { error: "Unknown item." };
  const cost = minor(text(form, "vendorCost"));
  if (cost !== undefined && (!Number.isFinite(cost) || cost < 0)) return { error: "Vendor cost must be a number in rupees." };
  const status = text(form, "vendorStatus");
  const body = {
    vendorStatus: ["pending", "confirmed", "declined"].includes(status) ? status : undefined,
    vendorCostMinor: cost !== undefined ? Math.round(cost) : undefined,
    costNotes: text(form, "costNotes") || undefined,
  };
  return send(text(form, "planId"), `/items/${itemId}`, "PATCH", body, "Saved.");
}

export async function addReplacement(_p: TeamState, form: FormData): Promise<TeamState> {
  const slug = text(form, "vendorSlug");
  if (!/^[a-z0-9-]{2,120}$/.test(slug)) return { error: "Enter the vendor’s profile slug (from their Mehflix link)." };
  let vendorId: string | undefined;
  try {
    vendorId = (await api<{ id?: string }>(`/api/vendors/${encodeURIComponent(slug)}`, { auth: "none" })).id;
  } catch (err) {
    return { error: describeApiError(err) };
  }
  if (!vendorId) return { error: "Vendor not found." };
  const replacesItemId = text(form, "replacesItemId");
  const cost = minor(text(form, "vendorCost"));
  if (cost !== undefined && (!Number.isFinite(cost) || cost < 0)) return { error: "Vendor cost must be a number in rupees." };
  return send(
    text(form, "planId"),
    "/items",
    "POST",
    {
      vendorId,
      replacesItemId: UUID.test(replacesItemId) ? replacesItemId : undefined,
      notes: text(form, "notes") || undefined,
      vendorCostMinor: cost !== undefined ? Math.round(cost) : undefined,
    },
    "Vendor added. The customer approves it when they accept the proposal.",
  );
}

export async function sendProposal(_p: TeamState, form: FormData): Promise<TeamState> {
  const ids = form.getAll("lineItemId").map(String);
  const prices = form.getAll("linePrice").map(String);
  const lines: { planItemId: string; priceMinor: number }[] = [];
  for (let i = 0; i < ids.length; i++) {
    const m = minor((prices[i] ?? "").trim());
    if (m === undefined || !Number.isFinite(m) || m < 0) return { error: "Give every confirmed vendor a price in rupees." };
    if (!UUID.test(ids[i]!)) return { error: "Unknown item." };
    lines.push({ planItemId: ids[i]!, priceMinor: Math.round(m) });
  }
  if (lines.length === 0) return { error: "Confirm at least one vendor before sending a proposal." };
  const days = Number(text(form, "validDays") || "7");
  const validUntil = Number.isFinite(days) && days > 0 && days <= 60 ? new Date(Date.now() + days * 86_400_000).toISOString() : undefined;
  return send(text(form, "planId"), "/proposals", "POST", { lines, validUntil, message: text(form, "message") || undefined }, "Proposal sent to the customer.");
}

export async function teamMessage(_p: TeamState, form: FormData): Promise<TeamState> {
  const body = text(form, "body");
  if (!body) return { error: "Write a message first." };
  return send(text(form, "planId"), "/messages", "POST", { body: body.slice(0, 4000) }, "Sent.");
}

export async function setEventManager(_p: TeamState, form: FormData): Promise<TeamState> {
  const userId = text(form, "userId");
  if (!UUID.test(userId)) return { error: "Choose a team member." };
  return send(text(form, "planId"), "/event-manager", "POST", { userId }, "Event manager set. The customer sees their name and number.");
}

export async function completePlan(_p: TeamState, form: FormData): Promise<TeamState> {
  if (form.get("confirm") !== "on") return { error: "Tick the box to confirm the event has happened." };
  return send(text(form, "planId"), "/complete", "POST", {}, "Marked complete. The customer can now leave reviews.");
}

/* ---------------- Team members (super admin) ---------------- */

export async function addTeamMember(_p: TeamState, form: FormData): Promise<TeamState> {
  const email = text(form, "email").toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email address." };
  try {
    await api("/api/team/members", { method: "POST", auth: "required", body: { email } });
  } catch (err) {
    return { error: describeApiError(err) };
  }
  revalidatePath("/team/members");
  return { ok: true, info: `${email} is now a Mehflix planner.` };
}

export async function removeTeamMember(_p: TeamState, form: FormData): Promise<TeamState> {
  const userId = text(form, "userId");
  if (!UUID.test(userId)) return { error: "Unknown team member." };
  try {
    await api(`/api/team/members/${userId}`, { method: "DELETE", auth: "required" });
  } catch (err) {
    return { error: describeApiError(err) };
  }
  revalidatePath("/team/members");
  return { ok: true, info: "Removed from the team." };
}
