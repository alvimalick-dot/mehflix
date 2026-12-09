import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { QuoteBuilder } from "@/components/partner/quote-builder";
import { loadOrError } from "@/lib/api/load";
import { getMyVendor, getVendorRequest } from "@/lib/api/partner";

export const metadata = { title: "Build a quote · Partner workspace · MEHFLIX" };

export default async function QuotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const loaded = await loadOrError(() => Promise.all([getVendorRequest(id), getMyVendor()]), { signInNext: `/partner/requests/${id}/quote` });
  if (!loaded.ok) {
    return (
      <>
        <PageHeader crumbs={[{ label: "Requests", href: "/partner/requests" }, { label: "Quote" }]} title="Build a quote" />
        <LoadError message={loaded.message} retryHref={`/partner/requests/${id}/quote`} />
      </>
    );
  }
  const [request, vendor] = loaded.data;
  if (!vendor) redirect("/partner/onboarding");
  if (!request) notFound();
  return <QuoteBuilder request={request} vendorName={vendor.name} category={vendor.category} />;
}
