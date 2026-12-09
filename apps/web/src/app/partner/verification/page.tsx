import Link from "next/link";
import { BoxField, Card, EmptyState, PageHeader } from "@/components/ui";
import { LoadError } from "@/components/partner/load-error";
import { TrustTiers } from "@/components/partner";
import { getVendorVerification, loadOrError } from "@/lib/api/vendor-portal";

export const metadata = { title: "Verification · Partner workspace · MEHFLIX" };

const statusLabel: Record<string, string> = {
  draft: "Draft",
  submitted: "Submitted",
  under_review: "Under review",
  approved: "Approved",
  rejected: "Rejected",
  needs_more_info: "Needs more information",
};

const documentLabel: Record<string, string> = {
  id: "Government ID",
  business_reg: "Business registration",
  utility_bill: "Proof of address",
  photos: "Work photos",
  link: "Reference link",
  other: "Other document",
};

const when = (value: string) =>
  new Intl.DateTimeFormat("en-PK", { timeZone: "Asia/Karachi", dateStyle: "medium" }).format(new Date(value));

export default async function VerificationPage() {
  const result = await loadOrError(getVendorVerification);
  if (!result.ok) {
    return (
      <>
        <PageHeader crumbs={[{ label: "Verification" }, { label: "Partner" }]} title="Verification" />
        <LoadError message={result.error} />
      </>
    );
  }
  const profile = result.data;
  const label = statusLabel[profile.verificationStatus] ?? profile.verificationStatus.replaceAll("_", " ");
  const latestReason = [...profile.events].reverse().find((event) => event.reasonText)?.reasonText;
  const actionNeeded = profile.verificationStatus === "rejected" || profile.verificationStatus === "needs_more_info";
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Verification" }, { label: "Partner" }]}
        title="Verification"
        subtitle={`${profile.businessName} · ${label}`}
      />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card title="Application status">
          <p className="text-xl font-bold">{label}</p>
          {latestReason && <p className="mt-3 text-sm text-muted">{latestReason}</p>}
          {actionNeeded && (
            <Link href="/partner/onboarding" className="mt-4 inline-flex min-h-11 items-center font-bold underline underline-offset-4">
              Update your application
            </Link>
          )}
        </Card>
        <Card title="Marketplace trust">
          <TrustTiers current={profile.trustTier} />
        </Card>
      </div>
      <Card title="Submitted documents" className="mt-5">
        {profile.documents.length === 0 ? (
          <EmptyState title="No documents submitted" body="Submit verification documents through onboarding." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {profile.documents.map((document) => (
              <BoxField key={document.id} label={documentLabel[document.kind] ?? document.kind}>
                {statusLabel[document.reviewStatus] ?? document.reviewStatus.replaceAll("_", " ")} · Uploaded {when(document.createdAt)}
              </BoxField>
            ))}
          </div>
        )}
      </Card>
      {profile.events.length > 0 && (
        <Card title="Review history" className="mt-5">
          <ol className="space-y-2 text-sm text-muted">
            {profile.events.map((event) => (
              <li key={event.id}>
                {when(event.createdAt)} · <span className="font-bold text-ink">{statusLabel[event.toStatus] ?? event.toStatus.replaceAll("_", " ")}</span>
                {event.reasonText && ` · ${event.reasonText}`}
              </li>
            ))}
          </ol>
        </Card>
      )}
    </>
  );
}
