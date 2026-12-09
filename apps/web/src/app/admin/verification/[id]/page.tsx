import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { VerificationReview } from "@/components/admin/verification-review";
import { cannedReasons } from "@/lib/admin-ui";
import { getVerification, isUuid } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { loadOrError } from "@/lib/api/load";

export const metadata = { title: "Verification · MEHFLIX admin" };

/** Application by API vendor id. Null when the id is not an application (the page 404s). */
function loadVerification(id: string) {
  return loadOrError(
    async () => {
      if (!isUuid(id)) return null;
      try {
        return await getVerification(id);
      } catch (err) {
        if (err instanceof ApiError && (err.status === 404 || err.status === 400)) return null;
        throw err;
      }
    },
    { signInNext: `/admin/verification/${id}` },
  );
}

export default async function VerificationReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const loaded = await loadVerification(id);
  if (!loaded.ok) {
    return (
      <div>
        <PageHeader crumbs={[{ label: "Verification", href: "/admin/verification" }, { label: "Operations" }]} title="Verification" />
        <LoadError message={loaded.message} retryHref={`/admin/verification/${id}`} />
      </div>
    );
  }
  const v = loaded.data;
  if (!v) notFound();

  return (
    <div>
      <PageHeader
        crumbs={[{ label: "Verification", href: "/admin/verification" }, { label: "Operations" }]}
        title={`Review ${v.vendor}`}
        subtitle={
          <>
            Verification #{v.id.slice(0, 8)} <span aria-hidden>·</span> {v.city} <span aria-hidden>·</span>{" "}
            <span className={v.overdue ? "text-error" : undefined}>SLA left: {v.slaLeft}</span>
          </>
        }
      />
      {/* key: remount after a review action so the form reflects the new status */}
      <VerificationReview key={`${v.id}:${v.stage ?? ""}`} v={v} reasons={cannedReasons} />
    </div>
  );
}
