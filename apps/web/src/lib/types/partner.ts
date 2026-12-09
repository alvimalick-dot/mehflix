/** Partner (vendor) workspace shapes. Amounts are whole rupees. */

export type VerificationStatus = "draft" | "review" | "rejected" | "more-info" | "submitted" | "approved";

export type RequestStatus = "new" | "sent";

/** A quote request sent to this vendor (API "inquiry"). */
export type PartnerRequest = {
  id: string;
  event: string;
  /** Session / sitting name, when the request is tied to one. */
  session: string;
  venue: string;
  date: string;
  status: RequestStatus;
  /** The client's message. */
  message: string;
  packageName?: string;
  /** Quotes sent so far, oldest first. */
  revisions: { n: number; price: number; delta?: number; terms?: string }[];
};

export type QuoteLine = { id: string; label: string; amount: number };

export type BookingStatus = "requested" | "accepted" | "paid" | "completed" | "cancelled" | "rejected" | "expired";

export type PartnerBooking = {
  id: string;
  event: string;
  date: string;
  isoDate: string;
  city: string;
  venue: string;
  total: number;
  advance: number;
  status: BookingStatus;
  /** Client contact, when the API shares it. */
  client?: string;
  company?: string;
  mobile?: string;
};

/** Date ranges (inclusive, Asia/Karachi calendar days) shown on the availability grid. */
export type DayRange = { id: string; from: string; to: string; label: string };

export type PartnerPackage = {
  id: string;
  name: string;
  description: string;
  pricingMode: "fixed" | "quote";
  /** Whole rupees; 0 when priced on request. */
  price: number;
  maxGuests?: number;
};

export type PartnerMedia = { id: string; url: string; kind: "gallery" | "cover" | "video"; caption?: string };

export type PlanView = {
  id: string;
  name: string;
  price: string;
  features: string[];
  cta: string;
  current: boolean;
  dark: boolean;
};
