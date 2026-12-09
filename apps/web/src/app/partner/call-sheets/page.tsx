import { EmptyState, PageHeader } from "@/components/ui";

export const metadata = { title: "Call sheets · Partner workspace · MEHFLIX" };

export default function PartnerCallSheetsPage() {
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Dashboard", href: "/partner" }, { label: "Call sheets" }]}
        title="Call sheets"
        subtitle="Event-day information is shared by your Mehflix event manager."
      />
      <EmptyState title="No call sheets available" body="A call sheet will appear here when the Mehflix team publishes one for a booking." />
    </>
  );
}
