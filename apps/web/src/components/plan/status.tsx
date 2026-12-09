import { PLAN_STATUS_LABEL, type PlanStatus } from "@/lib/api/plans";
import { cn } from "@/lib/cn";

const TONE: Record<PlanStatus, string> = {
  submitted: "bg-paper border border-line",
  in_review: "bg-rev-blue",
  proposal_sent: "bg-rev-yellow",
  negotiating: "bg-rev-blue",
  accepted: "bg-rev-yellow",
  booked: "bg-success text-white",
  completed: "bg-ink text-white",
  cancelled: "bg-line text-muted",
};

export function PlanStatusPill({ status, className }: { status: PlanStatus; className?: string }) {
  return <span className={cn("inline-block px-2.5 py-1 text-xs font-bold", TONE[status], className)}>{PLAN_STATUS_LABEL[status]}</span>;
}

const VENDOR_TONE = { pending: "text-muted", confirmed: "text-success", declined: "text-error", replaced: "text-muted line-through" } as const;
const VENDOR_LABEL = { pending: "Checking with vendor", confirmed: "Confirmed", declined: "Not available", replaced: "Replaced" } as const;

export function VendorStatusText({ status }: { status: keyof typeof VENDOR_LABEL }) {
  return <span className={cn("text-sm font-bold", VENDOR_TONE[status])}>{VENDOR_LABEL[status]}</span>;
}
