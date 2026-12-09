import { PageHeader, StateStrip } from "@/components/ui";
import { DataSourceBadge } from "@/components/ui/data-source";
import { PlanCards } from "@/components/partner/plans";
import { load } from "@/lib/api/load";
import { demoPlansView, getPlans } from "@/lib/api/partner";

export const metadata = { title: "Subscription · Partner workspace · MEHFLIX" };

export default async function SubscriptionPage() {
  // Plans are public config; there is no purchase / current-subscription endpoint yet.
  const loaded = await load(getPlans, demoPlansView);
  return (
    <>
      <DataSourceBadge loaded={loaded} />
      <PageHeader
        crumbs={[{ label: "Subscription" }, { label: "Partner" }]}
        title="Grow your business"
        subtitle="List for free. Upgrade for tools or promote your listing for a campaign."
      />
      <PlanCards plans={loaded.data} />
      <StateStrip empty="No subscription information yet" error="Couldn’t load subscription" />
    </>
  );
}
