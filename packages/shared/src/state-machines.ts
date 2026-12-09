import type { BookingStatus, VerificationStatus } from "./enums";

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

export function canTransition<T extends string>(
  map: Record<T, readonly T[]>,
  from: T,
  to: T,
): boolean {
  return map[from]?.includes(to) ?? false;
}
