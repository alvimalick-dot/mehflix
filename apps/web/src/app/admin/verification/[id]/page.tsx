import { notFound } from "next/navigation";
import { PageHeader, StateStrip } from "@/components/ui";
import { VerificationReview } from "@/components/admin/verification-review";
import { cannedReasons, verificationById } from "@/lib/mock-admin";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const v = verificationById((await params).id);
  return { title: v ? `Review ${v.vendor} · MEHFLIX admin` : "Verification · MEHFLIX admin" };
}

export default async function VerificationReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const v = verificationById((await params).id);
  if (!v) notFound();

  return (
    <div>
      <PageHeader
        crumbs={[{ label: "Verification", href: "/admin/verification" }, { label: "Operations" }]}
        title={`Review ${v.vendor}`}
        subtitle={
          <>
            Verification #{v.id} <span aria-hidden>·</span> {v.city} <span aria-hidden>·</span>{" "}
            <span className={v.overdue ? "text-error" : undefined}>SLA left: {v.slaLeft}</span>
          </>
        }
      />
      <VerificationReview v={v} reasons={cannedReasons} />
      <StateStrip empty="No records to display" error="Couldn't load verification" emptyAction="Clear filters" />
    </div>
  );
}
