import type { Metadata } from "next";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Call sheets" };

/** Call sheets have no API yet, so there is nothing real to list. */
export default function PartnerCallSheetsPage() {
  return (
    <div>
      <PageHeader crumbs={[{ label: "Dashboard", href: "/partner" }, { label: "Call sheets" }]} title="Call sheets" />
      <EmptyState
        title="No call sheets yet"
        body="Call sheets for your booked events are coming soon. Your bookings list every confirmed date."
        action={<ButtonLink href="/partner/bookings">View bookings</ButtonLink>}
      />
    </div>
  );
}
