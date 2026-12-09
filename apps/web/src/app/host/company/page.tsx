import type { Metadata } from "next";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Company settings · MEHFLIX" };

/** Company profiles, team invites and invoice details have no API yet. */
export default function CompanyPage() {
  return (
    <>
      <PageHeader crumbs={[{ label: "Overview", href: "/host" }, { label: "Company settings" }]} title="Company settings" />
      <EmptyState
        title="Company settings are coming soon"
        body="Team members, invoice details and saved vendors will be managed here."
        action={
          <ButtonLink href="/host/account" variant="secondary">
            Your account
          </ButtonLink>
        }
      />
    </>
  );
}
