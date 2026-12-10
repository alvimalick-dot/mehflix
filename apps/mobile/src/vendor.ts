import {
  vendorAvailabilitySchema,
  vendorRequestResponseSchema,
  type VendorAvailabilityInput,
  type VendorRequestResponse,
} from "@mehflix/shared";

import { api } from "@/src/api";

export type VendorProfile = {
  id: string;
  businessName: string;
  verificationStatus: string;
  city: { name: string };
  category: { name: string };
};

export type VendorRequest = {
  itemId: string;
  planId: string;
  eventType: { code: string; name: string } | null;
  session: { id: string; name: string | null; startsAt: string; endsAt: string } | null;
  city: string | null;
  guestCount: number | null;
  customerFirstName: string | null;
  package: { id: string; name: string } | null;
  vendorStatus: "pending" | "confirmed" | "declined" | "replaced";
  vendorCostMinor: string | null;
  planStatus: string;
};

export type VendorBooking = {
  id: string;
  startsAt: string;
  endsAt: string;
  eventType: { code: string; name: string } | null;
  city: string | null;
  guestCount: number | null;
  customerFirstName: string | null;
  package: { id: string; name: string } | null;
  status: string;
  vendorCostMinor: string | null;
  eventManager: { name: string | null; phone: string | null } | null;
};

export type VendorAvailability = {
  id: string;
  kind: "available" | "blackout";
  startAt: string;
  endAt: string;
  timezone: string;
  note: string | null;
  createdAt: string;
};

export type VendorEarnings = {
  managedOwedMinor: string;
  managedUpcomingMinor: string;
  managedOwedBookings: number;
  managedUpcomingBookings: number;
  grossPaid: string;
  refunded: string;
  netPaid: string;
  paymentCount: number;
};

export const getVendorProfile = () => api<VendorProfile>("/api/vendors/me/profile", { auth: true });

export const getVendorRequests = (status = "all") =>
  api<VendorRequest[]>(`/api/vendor/requests?status=${encodeURIComponent(status)}`, { auth: true });

export const getVendorRequest = (itemId: string) =>
  api<VendorRequest>(`/api/vendor/requests/${encodeURIComponent(itemId)}`, { auth: true });

export const respondToVendorRequest = (itemId: string, input: VendorRequestResponse) =>
  api<{ itemId: string; vendorStatus: VendorRequest["vendorStatus"] }>(
    `/api/vendor/requests/${encodeURIComponent(itemId)}/respond`,
    { method: "POST", auth: true, body: input },
  );

export const getVendorBookings = () => api<VendorBooking[]>("/api/vendor/bookings", { auth: true });

export const getVendorEarnings = () => api<VendorEarnings>("/api/vendors/me/earnings", { auth: true });

export const getVendorAvailability = (vendorId: string) =>
  api<VendorAvailability[]>(`/api/vendors/${encodeURIComponent(vendorId)}/availability`, { auth: true });

export const addVendorAvailability = (vendorId: string, input: VendorAvailabilityInput) =>
  api<VendorAvailability>(`/api/vendors/${encodeURIComponent(vendorId)}/availability`, {
    method: "POST",
    auth: true,
    body: input,
  });

export const deleteVendorAvailability = (vendorId: string, availabilityId: string) =>
  api<{ deleted: boolean }>(
    `/api/vendors/${encodeURIComponent(vendorId)}/availability/${encodeURIComponent(availabilityId)}`,
    { method: "DELETE", auth: true },
  );

export function parsePaisaInput(value: string): number | undefined {
  const match = value.trim().match(/^(\d+)(?:\.(\d{1,2}))?$/);
  if (!match) return undefined;
  const paisa = BigInt(match[1]) * 100n + BigInt((match[2] ?? "").padEnd(2, "0"));
  return paisa <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(paisa) : undefined;
}

export function paisaInput(value: string | null): string {
  if (value === null || !/^\d+$/.test(value)) return "";
  const paisa = BigInt(value);
  return `${paisa / 100n}.${String(paisa % 100n).padStart(2, "0")}`;
}

export function parseVendorResponse(input: unknown) {
  return vendorRequestResponseSchema.safeParse(input);
}

export function parseVendorAvailability(input: unknown) {
  return vendorAvailabilitySchema.safeParse(input);
}

export function pktDate(value: string | Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

export function pktDateTime(value: string): string {
  return new Intl.DateTimeFormat("en-PK", {
    timeZone: "Asia/Karachi",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function daysInRange(startAt: string, endAt: string): string[] {
  const start = pktDate(startAt);
  const end = pktDate(new Date(new Date(endAt).getTime() - 1));
  const cursor = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${end}T00:00:00Z`);
  const result: string[] = [];
  while (cursor <= last && result.length < 370) {
    result.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return result;
}
