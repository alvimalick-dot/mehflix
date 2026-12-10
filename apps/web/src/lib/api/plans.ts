/**
 * Managed plans: the customer's view (/api/plans) and the Mehflix team's view (/api/team).
 * Money arrives as minor-unit strings (paisa); convert with `rupees()` before formatting.
 */
import { api } from "./client";
import { listOf } from "./load";

export type PlanStatus = "submitted" | "in_review" | "proposal_sent" | "negotiating" | "accepted" | "booked" | "completed" | "cancelled";
export type VendorStatus = "pending" | "confirmed" | "declined" | "replaced";

export const PLAN_STATUS_LABEL: Record<PlanStatus, string> = {
  submitted: "Sent to Mehflix",
  in_review: "Team is contacting vendors",
  proposal_sent: "Price proposal ready",
  negotiating: "Counter-offer sent",
  accepted: "Accepted, booking amount due",
  booked: "Booked",
  completed: "Completed",
  cancelled: "Cancelled",
};

/** The customer-facing journey, in order (cancelled is shown separately). */
export const PLAN_STEPS: { status: PlanStatus[]; label: string }[] = [
  { status: ["submitted"], label: "Plan sent" },
  { status: ["in_review"], label: "Team contacts vendors" },
  { status: ["proposal_sent", "negotiating"], label: "Price proposal" },
  { status: ["accepted"], label: "Pay booking amount" },
  { status: ["booked"], label: "Booked" },
  { status: ["completed"], label: "Event done" },
];

export type PlanSummary = {
  id: string;
  status: PlanStatus;
  submittedAt: string;
  event: { id: string; title: string; type: string | null; city: string | null; guestCount: number | null; startsAt: string | null };
  itemCount: number;
  latestProposal: { totalMinor: string; status: string; validUntil: string | null } | null;
};

export type ProposalView = {
  id: string;
  version: number;
  status: "sent" | "countered" | "accepted" | "superseded" | "expired" | "withdrawn" | string;
  totalMinor: string;
  validUntil: string | null;
  message: string | null;
  counterAmountMinor: string | null;
  counterMessage: string | null;
  counteredAt: string | null;
  acceptedAt: string | null;
  createdAt: string;
  lines: { planItemId: string; priceMinor: string; label?: string | null }[];
};

export type CustomerPlan = {
  id: string;
  status: PlanStatus;
  submittedAt: string;
  bookedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  notes: string | null;
  event: {
    id: string;
    title: string;
    type: { code: string; name: string } | null;
    city: { slug: string; name: string } | null;
    guestCount: number | null;
    budgetMinMinor: string | null;
    budgetMaxMinor: string | null;
    sessions: { id: string; name: string; startsAt: string; endsAt: string; timezone: string }[];
    checklist: { id: string; label: string; kind: string; isRequired: boolean; completedAt: string | null }[];
  };
  items: {
    id: string;
    vendorStatus: VendorStatus;
    addedByTeam: boolean;
    replacesItemId: string | null;
    notes: string | null;
    vendor: {
      id: string;
      slug: string;
      businessName: string;
      ratingAvg: number;
      ratingCount: number;
      category: { slug: string; name: string };
      city: string;
      image: string | null;
    };
    package: { id: string; name: string } | null;
    session: { id: string; name: string; startsAt: string } | null;
    booking: { id: string; status: string } | null;
  }[];
  proposals: ProposalView[];
  payment: {
    bookingAmountPercent: number;
    bookingAmountMinor: string | null;
    paidMinor: string;
    refundedMinor: string;
    balanceMinor: string | null;
    payments: { id: string; amount: string; status: string; createdAt: string }[];
  };
  messages: { id: string; fromTeam: boolean; author: string; body: string; createdAt: string }[];
  timeline: { from: PlanStatus | null; to: PlanStatus; at: string }[];
  coordinator: { name: string } | null;
  eventManager: { name: string; phone: string | null; email: string | null } | null;
  platformReview: { rating: number; text: string | null } | null;
};

export type RefundRule = { code: string; label: string; refundPercent: number; minHoursBefore: number };
export type CancellationQuote = { paidMinor: string; refundPercent: number; refundMinor: string; rule: string; rules: RefundRule[] };

/* ---------------- Customer ---------------- */

export async function getMyPlans(): Promise<PlanSummary[]> {
  return listOf<PlanSummary>(await api<unknown>("/api/plans", { auth: "required" }));
}

export async function getMyPlan(id: string): Promise<CustomerPlan> {
  return api<CustomerPlan>(`/api/plans/${encodeURIComponent(id)}`, { auth: "required" });
}

export async function getCancellationQuote(id: string): Promise<CancellationQuote> {
  return api<CancellationQuote>(`/api/plans/${encodeURIComponent(id)}/cancellation`, { auth: "required" });
}

export async function getRefundRules(): Promise<RefundRule[]> {
  return listOf<RefundRule>(await api<unknown>("/api/config/refund-rules", { auth: "none", revalidate: 300 }));
}

export type PaymentConfig = { onlinePayments: boolean; testPayments: boolean };

/** Whether checkout can take a payment online. Fails closed: unknown means "no online payment". */
export async function getPaymentConfig(): Promise<PaymentConfig> {
  try {
    const raw = await api<Record<string, unknown>>("/api/config/booking-amount", { auth: "none" });
    return { onlinePayments: raw?.onlinePayments === true, testPayments: raw?.testPayments === true };
  } catch {
    return { onlinePayments: false, testPayments: false };
  }
}

/** "30+ days before: full refund" style line for a refund rule. */
export function describeRefundRule(r: RefundRule): string {
  const when = r.minHoursBefore >= 48 ? `${Math.round(r.minHoursBefore / 24)}+ days before` : r.minHoursBefore > 0 ? `${r.minHoursBefore}+ hours before` : "Later than that";
  const what = r.refundPercent >= 100 ? "full refund" : r.refundPercent <= 0 ? "booking amount is kept" : `${r.refundPercent}% refunded`;
  return `${when}: ${what}`;
}

/* ---------------- Team ---------------- */

export type TeamPlanSummary = {
  id: string;
  status: PlanStatus;
  submittedAt: string;
  customer: string;
  coordinator: string | null;
  event: { title: string; type: string | null; city: string | null; guestCount: number | null; startsAt: string | null };
  itemCount: number;
  messageCount: number;
};

export type TeamPlan = {
  id: string;
  status: PlanStatus;
  submittedAt: string;
  bookedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  notes: string | null;
  customer: { id: string; name: string | null; email: string; phone: string | null };
  coordinator: { id: string; name: string | null } | null;
  eventManager: { id: string; name: string | null; phone: string | null } | null;
  event: {
    id: string;
    title: string;
    type: { code: string; name: string } | null;
    city: { slug: string; name: string } | null;
    guestCount: number | null;
    budgetMinMinor: string | null;
    budgetMaxMinor: string | null;
    sessions: { id: string; name: string; startsAt: string; endsAt: string }[];
  };
  items: {
    id: string;
    vendorStatus: VendorStatus;
    addedByTeam: boolean;
    replacesItemId: string | null;
    notes: string | null;
    vendor: {
      id: string;
      slug: string;
      businessName: string;
      category: { slug: string; name: string };
      phone: string | null;
      email: string | null;
      address: string | null;
      packages: { id: string; name: string; pricingMode: string; priceAmount: string | null; priceMaxAmount: string | null; priceUnit: string | null }[];
    };
    package: { id: string; name: string } | null;
    session: { id: string; name: string; startsAt: string } | null;
    vendorCostMinor: string | null;
    costNotes: string | null;
    bookings: { id: string; status: string }[];
  }[];
  proposals: ProposalView[];
  money: {
    vendorCostTotalMinor: string;
    latestProposalTotalMinor: string | null;
    marginMinor: string | null;
    bookingAmountPercent: number;
    bookingAmountMinor: string | null;
    payments: { id: string; amount: string; status: string; provider: string; createdAt: string; refunded: string }[];
  };
  messages: { id: string; fromTeam: boolean; author: string | null; body: string; createdAt: string }[];
  timeline: { from: PlanStatus | null; to: PlanStatus; at: string; reason: string | null }[];
};

export type TeamMember = { id: string; email: string; phone: string | null; name: string; isAdmin: boolean; isPlanner: boolean; openPlans: number };

export async function getTeamPlans(q: { status?: string; mine?: boolean }): Promise<TeamPlanSummary[]> {
  return listOf<TeamPlanSummary>(
    await api<unknown>("/api/team/plans", { auth: "required", query: { status: q.status, mine: q.mine ? 1 : undefined } }),
  );
}

export async function getTeamPlan(id: string): Promise<TeamPlan> {
  return api<TeamPlan>(`/api/team/plans/${encodeURIComponent(id)}`, { auth: "required" });
}

export async function getTeamMembers(): Promise<TeamMember[]> {
  return listOf<TeamMember>(await api<unknown>("/api/team/members", { auth: "required" }));
}

/* ---------------- Formatting ---------------- */

const PKT = "Asia/Karachi";

export function formatDate(iso: string | null | undefined, withTime = false): string {
  if (!iso) return "Date to confirm";
  return new Intl.DateTimeFormat("en-PK", {
    timeZone: PKT,
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  }).format(new Date(iso));
}

export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat("en-PK", { timeZone: PKT, hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}
