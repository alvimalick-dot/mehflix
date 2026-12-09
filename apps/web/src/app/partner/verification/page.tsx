import { redirect } from "next/navigation";
import { BoxField, Card, PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { Chip, InkPanel, TrustTiers } from "@/components/partner";
import { loadOrError } from "@/lib/api/load";
import { getMyVendor } from "@/lib/api/partner";
import { verificationStates } from "@/lib/partner-ui";

export const metadata = { title: "Verification · Partner workspace · MEHFLIX" };

const STATUS_WORDS: Record<string, string> = {
  draft: "Draft",
  submitted: "Submitted",
  under_review: "Under review",
  approved: "Approved",
  rejected: "Rejected",
  needs_more_info: "Needs more info",
  pending: "Pending review",
};

const when = (iso?: string) =>
  iso ? new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", day: "numeric", month: "short", year: "numeric" }).format(new Date(iso)) : "";

export default async function VerificationPage() {
  const loaded = await loadOrError(getMyVendor, { signInNext: "/partner/verification" });
  if (!loaded.ok) {
    return (
      <>
        <PageHeader crumbs={[{ label: "Verification" }, { label: "Partner" }]} title="Verification" />
        <LoadError message={loaded.message} retryHref="/partner/verification" />
      </>
    );
  }
  if (!loaded.data) redirect("/partner/onboarding");
  const p = loaded.data;

  const key = p.verification;
  const base = verificationStates[key];
  const latestReason = p.verificationEvents.find((e) => e.reasonText)?.reasonText;
  const actionRequired = key === "rejected" || key === "more-info";
  const v = { ...base, body: actionRequired && latestReason ? latestReason : base.body };

  const docs = p.documents.map((d) => ({
    label: d.label,
    value: `${STATUS_WORDS[d.reviewStatus] ?? d.reviewStatus}${d.uploadedAt ? ` · Uploaded ${when(d.uploadedAt)}` : ""}`,
  }));
  const history = p.verificationEvents;

  return (
    <>
      <Chip className="mb-4 sm:hidden">{v.chip}</Chip>
      <PageHeader
        crumbs={[{ label: "Verification" }, { label: "Partner" }]}
        title={v.title}
        subtitle={`${p.name} · Verification application #${p.id.slice(0, 8).toUpperCase()}`}
      />

      <div className="grid items-stretch gap-5 lg:grid-cols-[1fr_1.13fr]">
        <InkPanel
          title={v.panelTitle}
          heading={v.heading}
          body={v.body}
          action={v.action}
          className="lg:order-2 lg:min-h-96"
        />
        <Card title="Marketplace trust tiers" className="lg:order-1">
          <TrustTiers current={p.tier} />
          {actionRequired && (
            <p className="mt-8 text-sm text-muted">Your public listing stays active while you resubmit.</p>
          )}
        </Card>
      </div>

      <Card title="Submitted documents" className="mt-5">
        {docs.length === 0 ? (
          <p className="text-muted">No documents uploaded yet.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {docs.map((d, i) => (
              <BoxField key={i} label={d.label}>
                {d.value}
              </BoxField>
            ))}
          </div>
        )}
        {history.length > 0 && (
          <ol className="mt-5 flex flex-col gap-1 text-sm text-muted" aria-label="Verification history">
            {history.map((e) => (
              <li key={e.id} className="tnum">
                {when(e.at)} · <span className="font-bold text-ink">{STATUS_WORDS[e.to] ?? e.to}</span>
                {e.reasonText && ` · ${e.reasonText}`}
              </li>
            ))}
          </ol>
        )}
      </Card>
    </>
  );
}
