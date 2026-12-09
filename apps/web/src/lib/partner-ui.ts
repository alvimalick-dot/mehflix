/** Fixed UI copy for the partner workspace (labels and status messages; no data). */
import type { BookingStatus, RequestStatus, VerificationStatus } from "@/lib/types/partner";

export const verificationStates: Record<
  VerificationStatus,
  { title: string; chip: string; panelTitle: string; heading: string; body: string; action: { label: string; href: string; primary: boolean } }
> = {
  draft: {
    title: "Not submitted",
    chip: "Draft",
    panelTitle: "Application status",
    heading: "Finish your application",
    body: "Add your business details and verification files, then submit them for review.",
    action: { label: "Continue application", href: "/partner/onboarding", primary: true },
  },
  approved: {
    title: "Verified",
    chip: "Verified",
    panelTitle: "Application status",
    heading: "Your business is verified",
    body: "Your listing is live in the marketplace.",
    action: { label: "Edit listing", href: "/partner/listing", primary: false },
  },
  review: {
    title: "Under review",
    chip: "Under review",
    panelTitle: "Application status",
    heading: "Application received",
    body: "We’re checking your submitted documents.",
    action: { label: "View documents", href: "/partner/onboarding?step=3", primary: false },
  },
  submitted: {
    title: "Under review",
    chip: "Submitted",
    panelTitle: "Application status",
    heading: "Documents received",
    body: "Your documents were received. Most reviews finish within two working days.",
    action: { label: "View documents", href: "/partner/onboarding?step=3", primary: false },
  },
  rejected: {
    title: "Rejected",
    chip: "Action required",
    panelTitle: "Action required",
    heading: "Fix your application",
    body: "Your application was not approved. Check your documents and resubmit.",
    action: { label: "Resubmit files", href: "/partner/onboarding?step=3", primary: true },
  },
  "more-info": {
    title: "Needs more info",
    chip: "Action required",
    panelTitle: "Action required",
    heading: "Provide more information",
    body: "We need more information to verify your business.",
    action: { label: "Resubmit files", href: "/partner/onboarding?step=3", primary: true },
  },
};

export const tierNotes = {
  listed: "Public listing is active",
  verified: "Identity and business checks",
  trusted: "Higher marketplace trust tier",
} as const;

export const requestStatusLabel: Record<RequestStatus, string> = { new: "New", sent: "Quote sent" };

export const bookingStatusLabel: Record<BookingStatus, string> = {
  requested: "Requested",
  paid: "Advance paid",
  accepted: "Accepted",
  completed: "Completed",
  cancelled: "Cancelled",
  rejected: "Declined",
  expired: "Expired",
};
