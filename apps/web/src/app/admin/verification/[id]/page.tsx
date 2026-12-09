import { notFound } from "next/navigation";
import { PageHeader, StateStrip } from "@/components/ui";
import { DataSourceBadge } from "@/components/ui/data-source";
import { VerificationReview } from "@/components/admin/verification-review";
import { getVerification } from "@/lib/api/admin";
import { load } from "@/lib/api/load";
import { cannedReasons, verificationById } from "@/lib/mock-admin";

/** Live application by API id; demo ids (V-824) and API 400/404s fall back to the demo record, if any. */
function loadVerification(id: string) {
  return load(() => getVerification(id), () => verificationById(id) ?? null, { needsAuth: true });
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { data: v } = await loadVerification((await params).id);
  return { title: v ? `Review ${v.vendor} · MEHFLIX admin` : "Verification · MEHFLIX admin" };
}

export default async function VerificationReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const loaded = await loadVerification((await params).id);
  const v = loaded.data;
  if (!v) notFound();
  const ref = v.vendorId ? v.id.slice(0, 8) : v.id;

  return (
    <div>
      <DataSourceBadge loaded={loaded} />
      <PageHeader
        crumbs={[{ label: "Verification", href: "/admin/verification" }, { label: "Operations" }]}
        title={`Review ${v.vendor}`}
        subtitle={
          <>
            Verification #{ref} <span aria-hidden>·</span> {v.city} <span aria-hidden>·</span>{" "}
            <span className={v.overdue ? "text-error" : undefined}>SLA left: {v.slaLeft}</span>
          </>
        }
      />
      {/* key: remount after a review action so the form reflects the new status */}
      <VerificationReview key={`${v.id}:${v.stage ?? ""}`} v={v} reasons={cannedReasons} />
      <StateStrip empty="No records to display" error="Couldn't load verification" emptyAction="Clear filters" />
    </div>
  );
}
