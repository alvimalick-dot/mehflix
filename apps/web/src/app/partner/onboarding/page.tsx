import { PageHeader, StateStrip } from "@/components/ui";
import { OnboardingForm } from "@/components/partner/onboarding-form";

export const metadata = { title: "List your business · Partner workspace · MEHFLIX" };

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ step?: string }> }) {
  const { step } = await searchParams;
  const n = Math.min(3, Math.max(1, Number(step) || 1));
  return (
    <>
      <PageHeader
        className="hidden lg:block"
        crumbs={[{ label: "Verification", href: "/partner/verification" }, { label: "Partner" }]}
        title="List your business"
        subtitle="Free to list · Business details and verification"
      />
      <OnboardingForm key={n} initialStep={n} />
      <StateStrip empty="No verification information yet" error="Couldn’t load verification" />
    </>
  );
}
