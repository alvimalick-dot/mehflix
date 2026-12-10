import type { BookingStatus, PlanStatus, VerificationStatus } from "./enums";

export const BOOKING_TRANSITIONS: Record<BookingStatus, readonly BookingStatus[]> = {
  requested: ["accepted", "rejected", "cancelled", "expired"],
  accepted: ["paid", "cancelled", "expired"],
  paid: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
  rejected: [],
  expired: [],
};

export const VERIFICATION_TRANSITIONS: Record<VerificationStatus, readonly VerificationStatus[]> = {
  draft: ["submitted"],
  submitted: ["under_review"],
  under_review: ["approved", "rejected", "needs_more_info"],
  needs_more_info: ["submitted"],
  rejected: ["submitted"],
  approved: [],
};

/**
 * Managed plan lifecycle. The team reviews and proposes; the customer may counter
 * (negotiating) or accept; paying the booking amount books the vendors.
 */
export const PLAN_TRANSITIONS: Record<PlanStatus, readonly PlanStatus[]> = {
  submitted: ["in_review", "proposal_sent", "cancelled"],
  in_review: ["proposal_sent", "cancelled"],
  // in_review: the customer changed the service level, so the open proposal is withdrawn.
  proposal_sent: ["proposal_sent", "negotiating", "accepted", "in_review", "cancelled"],
  negotiating: ["proposal_sent", "in_review", "cancelled"],
  accepted: ["booked", "cancelled"],
  booked: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

export function canTransition<T extends string>(
  map: Record<T, readonly T[]>,
  from: T,
  to: T,
): boolean {
  return map[from]?.includes(to) ?? false;
}
