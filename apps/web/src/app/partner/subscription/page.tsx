import { EmptyState, PageHeader } from "@/components/ui";
import { LoadError } from "@/components/partner/load-error";
import { PlanCards } from "@/components/partner/plans";
import { getVendorSubscriptionPlans, loadOrError } from "@/lib/api/vendor-portal";

export const metadata = { title: "Subscription · Partner workspace · MEHFLIX" };

export default async function SubscriptionPage() {
  const result = await loadOrError(getVendorSubscriptionPlans);
  if (!result.ok) {
    return (
      <>
        <PageHeader crumbs={[{ label: "Subscription" }, { label: "Partner" }]} title="Subscription plans" />
        <LoadError message={result.error} />
      </>
    );
  }
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Subscription" }, { label: "Partner" }]}
        title="Subscription plans"
        subtitle="Current plans published by Mehflix."
      />
      {result.data.length ? <PlanCards plans={result.data} /> : <EmptyState title="No subscription plans available" body="Check again later or contact the Mehflix team." />}
    </>
  );
}
