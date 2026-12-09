import Link from "next/link";
import { redirect } from "next/navigation";
import { BoxField, Card, PageHeader, StateStrip } from "@/components/ui";
import { DataSourceBadge } from "@/components/ui/data-source";
import { Chip, InkPanel, TrustTiers } from "@/components/partner";
import { load } from "@/lib/api/load";
import { demoProfile, getMyVendor } from "@/lib/api/partner";
import { cn } from "@/lib/cn";
import { partner, verificationDocs, verificationStates, type VerificationStatus } from "@/lib/mock-partner";

export const metadata = { title: "Verification · Partner workspace · MEHFLIX" };

const order: { id: VerificationStatus; label: string }[] = [
  { id: "review", label: "Under review" },
  { id: "more-info", label: "Needs more info" },
  { id: "rejected", label: "Rejected" },
];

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

export default async function VerificationPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const loaded = await load(getMyVendor, demoProfile, { needsAuth: true });
  if (!loaded.data) redirect("/partner/onboarding");
  const p = loaded.data;
  const live = loaded.source === "api";

  // Demo: the switcher previews each review outcome. Live: the API's status decides.
  const key: VerificationStatus = live
    ? p.verification
    : status && status in verificationStates
      ? (status as VerificationStatus)
      : "review";
  const base = verificationStates[key];
  const latestReason = p.verificationEvents.find((e) => e.reasonText)?.reasonText;
  const actionRequired = key === "rejected" || key === "more-info";
  const v = live
    ? {
        ...base,
        body: actionRequired && latestReason ? latestReason : base.body.replace(partner.name, p.name),
        heading: actionRequired ? (key === "rejected" ? "Fix your application" : "Provide more information") : base.heading,
      }
    : base;

  const docs = live
    ? p.documents.map((d) => ({ label: d.label, value: `${STATUS_WORDS[d.reviewStatus] ?? d.reviewStatus}${d.uploadedAt ? ` · Uploaded ${when(d.uploadedAt)}` : ""}` }))
    : verificationDocs.map((d) => ({ label: d.label, value: d.file ? `${d.file} · Pending review` : "Not uploaded" }));
  const history = live ? p.verificationEvents : [];

  return (
    <>
      <DataSourceBadge loaded={loaded} />
      <Chip className="mb-4 sm:hidden">{v.chip}</Chip>
      <PageHeader
        crumbs={[{ label: "Verification" }, { label: "Partner" }]}
        title={v.title}
        subtitle={`${p.name} · Verification application #${live ? p.id.slice(0, 8).toUpperCase() : partner.verificationId}`}
      />

      {/* Demo switcher between the review outcomes shown on the boards */}
      {!live && (
        <nav aria-label="Verification outcome" className="no-print -mt-4 mb-6 flex flex-wrap gap-2 text-sm">
          {order.map((o) => (
            <Link
              key={o.id}
              href={`/partner/verification?status=${o.id}`}
              aria-current={o.id === key || (o.id === "review" && key === "submitted") ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center border px-4 font-bold",
                o.id === key || (o.id === "review" && key === "submitted") ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink",
              )}
            >
              {o.label}
            </Link>
          ))}
        </nav>
      )}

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

      <StateStrip empty="No verification information yet" error="Couldn’t load verification" />
    </>
  );
}
