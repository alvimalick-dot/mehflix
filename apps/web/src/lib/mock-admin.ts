/**
 * Demo data for the marketplace admin (Figma board z7). Replace with API
 * calls once the admin endpoints exist. Amounts are whole rupees.
 * Identity document numbers are never stored here unmasked.
 */
import type { Tier } from "@/components/ui";

export const adminStats = [
  { label: "Active vendors", value: 482, inverted: true },
  { label: "Active events", value: 128 },
  { label: "Bookings", value: 306 },
  { label: "Open verifications", value: 24 },
];

export const supplyByCity = [
  { city: "Lahore", vendors: 172, lead: "Sound & lights leads", leadCount: 54 },
  { city: "Karachi", vendors: 155, lead: "Catering leads", leadCount: 62 },
  { city: "Islamabad", vendors: 103, lead: "Venues lead", leadCount: 39 },
  { city: "Rawalpindi", vendors: 52, lead: "Stage & décor leads", leadCount: 16 },
];

/* ------------------------------------------------------------------ */
/* Verification                                                        */
/* ------------------------------------------------------------------ */

export type VerificationStatus = "Needs review" | "Under review" | "Escalated" | "Needs info" | "Rejected" | "Approved" | "Draft";

export type VerificationDoc = {
  /** API document id (live data only): opened through a short-lived signed URL. */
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
  /** Live data only: the API vendor id and raw verification status (drives which actions are allowed). */
  vendorId?: string;
  stage?: "draft" | "submitted" | "under_review" | "approved" | "rejected" | "needs_more_info";
};

export const verifications: Verification[] = [
  {
    id: "V-824",
    vendor: "Sonic Craft PK",
    city: "Lahore",
    category: "Sound & lights",
    slaLeft: "12h 08m",
    slaMinutes: 728,
    flag: "Duplicate phone",
    status: "Needs review",
    submittedBy: "Ali Raza",
    currentTier: "listed",
    matchedListing: "Sonic Craft Lahore · Listed",
    docs: [
      {
        kind: "Identity document",
        title: "Ali Raza",
        lines: ["CNIC · •••••-•••••••-7", "Owner identity · Submitted by Ali Raza", "Photo matches profile: Yes"],
      },
      {
        kind: "Registration document",
        title: "Sonic Craft PK",
        lines: [
          "Business registration · Submitted by Ali Raza",
          "Registered city: Lahore\nCategory: Event production and sound services",
        ],
      },
      {
        kind: "Tax document",
        title: "Sonic Craft PK",
        lines: ["NTN · •••••7-3", "Active taxpayer status · Checked 29 Jan 2027"],
      },
    ],
  },
  {
    id: "V-821",
    vendor: "The Grand Atrium",
    city: "Islamabad",
    category: "Venues",
    slaLeft: "18h 55m",
    slaMinutes: 1135,
    status: "Under review",
    submittedBy: "Faisal Mehmood",
    currentTier: "listed",
    docs: [
      { kind: "Identity document", title: "Faisal Mehmood", lines: ["CNIC · •••••-•••••••-1", "Owner identity"] },
      {
        kind: "Registration document",
        title: "The Grand Atrium",
        lines: ["Business registration · Submitted by Faisal Mehmood", "Registered city: Islamabad\nCategory: Venue hire"],
      },
    ],
  },
  {
    id: "V-817",
    vendor: "Copper Spoon Co.",
    city: "Karachi",
    category: "Catering",
    slaLeft: "Overdue 02h",
    overdue: true,
    slaMinutes: -120,
    flag: "Duplicate NTN",
    status: "Escalated",
    submittedBy: "Mariam Siddiqui",
    currentTier: "listed",
    matchedListing: "Copper Spoon Catering · Listed",
    docs: [
      { kind: "Identity document", title: "Mariam Siddiqui", lines: ["CNIC · •••••-•••••••-4", "Owner identity"] },
      { kind: "Tax document", title: "Copper Spoon Co.", lines: ["NTN · •••••2-9", "Matches another application"] },
    ],
  },
  {
    id: "V-812",
    vendor: "Twin City Stages",
    city: "Rawalpindi",
    category: "Stage & décor",
    slaLeft: "31h 02m",
    slaMinutes: 1862,
    status: "Needs info",
    submittedBy: "Usman Tariq",
    currentTier: "listed",
    docs: [
      {
        kind: "Registration document",
        title: "Twin City Stages",
        lines: ["Business registration · Submitted by Usman Tariq", "Registered city: Rawalpindi\nCategory: Staging and truss"],
      },
    ],
  },
];

export const verificationById = (id: string) => verifications.find((v) => v.id.toLowerCase() === id.toLowerCase());

export const cannedReasons = [
  "Unreadable document",
  "Name does not match the identity document",
  "Document expired",
  "Business not registered in the listed city",
  "Duplicate application",
  "Category does not match the documents",
];

/* ------------------------------------------------------------------ */
/* People & companies                                                  */
/* ------------------------------------------------------------------ */

export type Account = {
  id: string;
  name: string;
  type: "Vendor" | "Customer" | "Company" | "Admin";
  city: string;
  tier?: Tier;
  status: "Active" | "Suspended" | "Deleted";
  email?: string;
};

export const accounts: Account[] = [
  { id: "a1", name: "Sonic Craft PK", type: "Vendor", city: "Lahore", tier: "verified", status: "Active" },
  { id: "a2", name: "Hira Ahmed", type: "Customer", city: "Islamabad", status: "Active" },
  { id: "a3", name: "Brand Futures Studio", type: "Company", city: "Islamabad", status: "Active" },
  { id: "a4", name: "Twin City Stages", type: "Vendor", city: "Rawalpindi", tier: "listed", status: "Suspended" },
];

/* ------------------------------------------------------------------ */
/* Disputes                                                            */
/* ------------------------------------------------------------------ */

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
  /** Live data only. */
  bookingId?: string;
  resolution?: string | null;
};

export const disputes: Dispute[] = [
  {
    id: "D-083",
    event: "Lahore Live",
    vendor: "Stagecraft Lahore",
    city: "Lahore",
    advance: 72000,
    status: "Needs review",
    customerIssue: "Client reports setup was incomplete at soundcheck.",
    vendorReply: "Crew shared setup photos and time stamps.",
    evidence: "Run-of-show.pdf · 3 photos · 2 messages",
  },
  {
    id: "D-084",
    event: "Campus Connect",
    vendor: "Twin City Stages",
    city: "Rawalpindi",
    advance: 39000,
    status: "Awaiting evidence",
    customerIssue: "Stage delivered two hours after the agreed call time.",
    vendorReply: "Road closure on Murree Road delayed the truck.",
    evidence: "1 photo · 4 messages",
  },
  {
    id: "D-081",
    event: "Brand Sprint",
    vendor: "Copper Spoon Co.",
    city: "Karachi",
    advance: 66000,
    status: "Resolved",
    customerIssue: "Headcount reduced; customer asked for a partial refund.",
    vendorReply: "Agreed to refund the unused per-head portion.",
    evidence: "Revised quote · 2 messages",
  },
];

export const disputeById = (id: string) => disputes.find((d) => d.id.toLowerCase() === id.toLowerCase());

export const resolutionTypes = [
  "Release advance to vendor",
  "Full refund to customer",
  "Partial refund to customer",
  "Close with no change",
];

/** Refund rules shown beside the resolution form (platform settings). */
export const refundRules: [string, string][] = [
  ["Cancelled 14+ days before", "Full advance refunded"],
  ["Cancelled 3–13 days before", "50% of advance refunded"],
  ["Cancelled under 3 days", "No refund"],
  ["Vendor no-show", "Full advance refunded"],
];

/* ------------------------------------------------------------------ */
/* Reviews                                                             */
/* ------------------------------------------------------------------ */

export type FlaggedReview = {
  id: string;
  vendor: string;
  rating: number;
  reason: string;
  severe?: boolean;
  status: "Pending" | "In review" | "Published" | "Rejected";
};

export const flaggedReviews: FlaggedReview[] = [
  { id: "R-671", vendor: "Sonic Craft PK", rating: 4, reason: "Contains phone number", status: "Pending" },
  { id: "R-655", vendor: "The Grand Atrium", rating: 2, reason: "Vendor appeal", status: "In review" },
  { id: "R-639", vendor: "Copper Spoon Co.", rating: 5, reason: "Duplicate review", severe: true, status: "Pending" },
];

/* ------------------------------------------------------------------ */
/* Catalog                                                             */
/* ------------------------------------------------------------------ */

export const catalogItems = [
  { kind: "Category", value: "Sound & lights · Enabled" },
  { kind: "City", value: "Rawalpindi · Enabled" },
  { kind: "Event type", value: "Corporate / brand · Enabled" },
  { kind: "Other supported types", value: "Concert, birthday, university and wedding" },
];

export const fieldTypes = ["Text", "Number", "Yes or no", "Choice list", "Date"];

/* ------------------------------------------------------------------ */
/* Audit log                                                           */
/* ------------------------------------------------------------------ */

export const auditLog = [
  { id: "l1", actor: "Sana Noor", action: "Requested more information", target: "Verification #V-824", time: "29 Jan 2027 · 14:08" },
  { id: "l2", actor: "Omar Iqbal", action: "Enabled city", target: "Rawalpindi", time: "29 Jan 2027 · 12:24" },
  { id: "l3", actor: "Sana Noor", action: "Kept review", target: "Review #R-639", time: "28 Jan 2027 · 17:50" },
  { id: "l4", actor: "Omar Iqbal", action: "Updated role", target: "Sana Noor · Reviewer", time: "28 Jan 2027 · 16:33" },
];

/* ------------------------------------------------------------------ */
/* Roles                                                               */
/* ------------------------------------------------------------------ */

export const adminRoles = [
  {
    role: "Reviewer",
    member: "Sana Noor",
    items: [
      ["Can review", "Verification cases and review moderation"],
      ["Cannot manage", "Roles, catalog configuration or admin accounts"],
    ] as [string, string][],
  },
  {
    role: "Super-admin",
    member: "Omar Iqbal",
    items: [
      ["Can configure", "Roles, categories, cities and event types"],
      ["Can oversee", "Disputes and audit logs"],
    ] as [string, string][],
  },
];

/* ------------------------------------------------------------------ */
/* Notifications                                                       */
/* ------------------------------------------------------------------ */

export const adminNotifications = [
  { id: "n1", unread: true, title: "Verification #V-817 is past the 48-hour target", body: "Copper Spoon Co. · Escalated", time: "14:20", href: "/admin/verification/V-817" },
  { id: "n2", unread: true, title: "New dispute #D-083 opened", body: "Lahore Live · PKR 72,000 protected advance", time: "13:05", href: "/admin/bookings/D-083" },
  { id: "n3", unread: false, title: "Duplicate phone flagged on #V-824", body: "Matches Sonic Craft Lahore · Listed", time: "Yesterday", href: "/admin/verification/V-824" },
  { id: "n4", unread: false, title: "Review #R-655 appealed by vendor", body: "The Grand Atrium · 2 / 5", time: "Yesterday", href: "/admin/reviews" },
];
