import type { PlanStatus } from "./enums";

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
