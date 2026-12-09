import { EmptyState, PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { PlanCards } from "@/components/partner/plans";
import { loadOrError } from "@/lib/api/load";
import { getPlans } from "@/lib/api/partner";

export const metadata = { title: "Subscription · Partner workspace · MEHFLIX" };

export default async function SubscriptionPage() {
  // Plans are public config; there is no purchase / current-subscription endpoint yet.
  const loaded = await loadOrError(getPlans);
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Subscription" }, { label: "Partner" }]}
        title="Plans"
        subtitle="Listing on Mehflix is free. Paid plans are shown for reference and can’t be bought here yet."
      />
      {!loaded.ok ? (
        <LoadError message={loaded.message} retryHref="/partner/subscription" />
      ) : loaded.data.length === 0 ? (
        <EmptyState title="No plans published yet" />
      ) : (
        <PlanCards plans={loaded.data} />
      )}
    </>
  );
}
