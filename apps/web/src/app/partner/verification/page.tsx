import Link from "next/link";
import { Card, PageHeader, StateStrip } from "@/components/ui";
import { Chip, InkPanel, TrustTiers } from "@/components/partner";
import { cn } from "@/lib/cn";
import { partner, verificationStates, type VerificationStatus } from "@/lib/mock-partner";

export const metadata = { title: "Verification · Partner workspace · MEHFLIX" };

const order: { id: VerificationStatus; label: string }[] = [
  { id: "review", label: "Under review" },
  { id: "more-info", label: "Needs more info" },
  { id: "rejected", label: "Rejected" },
];

export default async function VerificationPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const key: VerificationStatus = status && status in verificationStates ? (status as VerificationStatus) : "review";
  const v = verificationStates[key];
  const actionRequired = key === "rejected" || key === "more-info";

  return (
    <>
      <Chip className="mb-4 sm:hidden">{v.chip}</Chip>
      <PageHeader
        crumbs={[{ label: "Verification" }, { label: "Partner" }]}
        title={v.title}
        subtitle={`${partner.name} · Verification application #${partner.verificationId}`}
      />

      {/* Demo switcher between the review outcomes shown on the boards */}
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

      <div className="grid items-stretch gap-5 lg:grid-cols-[1fr_1.13fr]">
        <InkPanel
          title={v.panelTitle}
          heading={v.heading}
          body={v.body}
          action={v.action}
          className="lg:order-2 lg:min-h-96"
        />
        <Card title="Marketplace trust tiers" className="lg:order-1">
          <TrustTiers current="listed" />
          {actionRequired && (
            <p className="mt-8 text-sm text-muted">Your public listing stays active while you resubmit.</p>
          )}
        </Card>
      </div>

      <StateStrip empty="No verification information yet" error="Couldn’t load verification" />
    </>
  );
}
