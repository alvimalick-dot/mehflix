import { PageHeader, StateStrip } from "@/components/ui";
import { PlanCards } from "@/components/partner/plans";

export const metadata = { title: "Subscription · Partner workspace · MEHFLIX" };

export default function SubscriptionPage() {
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Subscription" }, { label: "Partner" }]}
        title="Grow your business"
        subtitle="List for free. Upgrade for tools or promote your listing for a campaign."
      />
      <PlanCards />
      <StateStrip empty="No subscription information yet" error="Couldn’t load subscription" />
    </>
  );
}
