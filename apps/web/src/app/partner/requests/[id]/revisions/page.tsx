import { notFound, redirect } from "next/navigation";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { QuoteStack } from "@/components/ui/production";
import { RevisionHistory } from "@/components/partner";
import { loadOrError } from "@/lib/api/load";
import { getMyVendor, getVendorRequest } from "@/lib/api/partner";

export const metadata = { title: "Quote revision history · Partner workspace · MEHFLIX" };

export default async function RevisionsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const loaded = await loadOrError(() => Promise.all([getVendorRequest(id), getMyVendor()]), { signInNext: `/partner/requests/${id}/revisions` });
  if (!loaded.ok) {
    return (
      <>
        <PageHeader crumbs={[{ label: "Requests", href: "/partner/requests" }, { label: "Revision history" }]} title="Quote revision history" />
        <LoadError message={loaded.message} retryHref={`/partner/requests/${id}/revisions`} />
      </>
    );
  }
  const [r, vendor] = loaded.data;
  if (!vendor) redirect("/partner/onboarding");
  if (!r) notFound();
  const revisions = r.revisions;
  const latest = revisions[revisions.length - 1];
  return (
    <>
      <PageHeader
        crumbs={[
          { label: "Requests", href: "/partner/requests" },
          { label: r.event, href: `/partner/requests/${r.id}` },
          { label: "Revision history" },
        ]}
        title="Quote revision history"
        subtitle={r.event}
      />
      {!latest ? (
        <EmptyState
          title="No quotes sent yet"
          body="Quotes you send for this request appear here, oldest first."
          action={<ButtonLink href={`/partner/requests/${r.id}/quote`}>Send a quote</ButtonLink>}
        />
      ) : (
        <div className="grid items-start gap-8 lg:grid-cols-[1fr_1.2fr]">
          <section aria-label="Revisions">
            <RevisionHistory revisions={revisions} detailed />
            <p className="mt-6 text-muted">Revision {latest.n} is the latest. The previous papers stay in this history.</p>
            <ButtonLink href={`/partner/requests/${r.id}/quote`} variant="secondary" className="mt-8 w-full sm:w-56">
              Revise quote
            </ButtonLink>
          </section>
          <QuoteStack
            vendor={vendor.name}
            scope={r.session || r.event}
            meta={[r.event, r.date, ...(latest.terms ? [latest.terms] : [])]}
            revisions={revisions}
            className="hidden lg:block"
          />
        </div>
      )}
    </>
  );
}
