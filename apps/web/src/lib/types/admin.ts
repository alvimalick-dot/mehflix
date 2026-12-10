/** Marketplace admin shapes. Amounts are whole rupees. Identity document numbers are never shown unmasked. */
import type { Tier } from "@/components/ui";

export type VerificationStatus = "Needs review" | "Under review" | "Escalated" | "Needs info" | "Rejected" | "Approved" | "Draft";

export type VerificationDoc = {
  /** API document id: opened through a short-lived signed URL. */
  docId?: string;
  kind: string;
  title: string;
  lines: string[];
};

export type Verification = {
  id: string;
  vendor: string;
  city: string;
  category: string;
  slaLeft: string;
  overdue?: boolean;
  /** Minutes left on the 48-hour target; negative when overdue. Used for sorting. */
  slaMinutes: number;
  flag?: string;
  status: VerificationStatus;
  submittedBy: string;
  currentTier: Tier;
  matchedListing?: string;
  docs: VerificationDoc[];
  /** The API vendor id and raw verification status (drives which actions are allowed). */
  vendorId?: string;
  stage?: "draft" | "submitted" | "under_review" | "approved" | "rejected" | "needs_more_info";
  /** Mehflix's commission in basis points (1250 = 12.5%); null until a super admin sets it. */
  commissionBps?: number | null;
};

/** An approved vendor and its commission, for the vendors & commission list. */
export type VendorCommissionRow = {
  vendorId: string;
  vendor: string;
  city: string;
  category: string;
  commissionBps: number | null;
  suspended: boolean;
};

export type Account = {
  id: string;
  name: string;
  type: "Vendor" | "Customer" | "Company" | "Admin";
  city: string;
  tier?: Tier;
  status: "Active" | "Suspended" | "Deleted";
  email?: string;
};

export type Dispute = {
  id: string;
  event: string;
  vendor: string;
  city: string;
  /** Protected advance in whole rupees; null when the API doesn't expose it. */
  advance: number | null;
  status: "Needs review" | "Awaiting evidence" | "Under review" | "Resolved" | "Rejected";
  customerIssue: string;
  vendorReply: string;
  evidence: string;
  bookingId?: string;
  resolution?: string | null;
};

export type FlaggedReview = {
  id: string;
  vendor: string;
  rating: number;
  reason: string;
  severe?: boolean;
  status: "Pending" | "In review" | "Published" | "Rejected";
};
