import { PageHeader, StateStrip } from "@/components/ui";
import { DataSourceBadge } from "@/components/ui/data-source";
import { OnboardingForm, type OnboardingDefaults } from "@/components/partner/onboarding-form";
import type { DocSlotId } from "@/components/partner/documents";
import { load } from "@/lib/api/load";
import { getSessionUser } from "@/lib/api/session";
import {
  demoCategoryOptions,
  demoCityOptions,
  demoProfile,
  getMyVendor,
  getOnboardingOptions,
  type PartnerProfile,
} from "@/lib/api/partner";

export const metadata = { title: "List your business · Partner workspace · MEHFLIX" };

const SLOT_FOR_KIND: Record<string, DocSlotId> = { id: "gov-id", business_reg: "registration", photos: "photos" };

/** "+923215550182" → "321 5550182" for the +92 phone field. */
const national = (phone: string) => {
  const d = phone.replace(/\D/g, "").replace(/^92/, "").replace(/^0/, "");
  return d.length > 3 ? `${d.slice(0, 3)} ${d.slice(3)}` : d;
};

function defaultsFor(p: PartnerProfile | null): OnboardingDefaults {
  const f = p?.fields ?? {};
  const text = (v: unknown) => (typeof v === "string" ? v : "");
  return {
    name: p?.name ?? "",
    categorySlug: p?.categorySlug ?? "",
    subtypeSlug: p?.subtypeSlug ?? "",
    citySlug: p?.citySlug ?? "",
    radius: text(f.serviceRadius),
    phone: p?.phone ? national(p.phone) : "",
    capacity: text(f.capacityNotes),
  };
}

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ step?: string }> }) {
  const { step } = await searchParams;
  const n = Math.min(3, Math.max(1, Number(step) || 1));
  const [loaded, user] = await Promise.all([
    load(
      async () => {
        const [profile, options] = await Promise.all([getMyVendor(), getOnboardingOptions()]);
        return { profile, ...options };
      },
      () => ({ profile: demoProfile(), categories: demoCategoryOptions, cities: demoCityOptions }),
      { needsAuth: true },
    ),
    getSessionUser(),
  ]);
  const live = loaded.source === "api";
  const { profile, categories, cities } = loaded.data;
  const defaults = live
    ? defaultsFor(profile)
    : { ...defaultsFor(profile), phone: "321 555 0182" };
  const uploaded: Partial<Record<DocSlotId, string>> = {};
  for (const d of profile?.documents ?? []) {
    const slot = SLOT_FOR_KIND[d.kind];
    if (slot && !uploaded[slot]) uploaded[slot] = `${d.label} · ${d.reviewStatus === "pending" ? "Pending review" : d.reviewStatus.replace(/_/g, " ")}`;
  }
  // POST /api/vendors requires the vendor role; phone-code sign-up always creates customer accounts.
  const customerOnly = live && !profile && user && !user.roles.includes("vendor");

  return (
    <>
      <DataSourceBadge loaded={loaded} />
      <PageHeader
        className="hidden lg:block"
        crumbs={[{ label: "Verification", href: "/partner/verification" }, { label: "Partner" }]}
        title="List your business"
        subtitle="Free to list · Business details and verification"
      />
      {customerOnly && (
        <p role="note" className="mb-5 border-[1.5px] border-ink bg-rev-yellow p-3 text-sm">
          <span className="font-bold">This account is a customer account.</span> Vendor listings need an account created with
          “Supplying events” selected. Accounts made with a phone code are customer accounts.
        </p>
      )}
      <OnboardingForm
        key={n}
        initialStep={n}
        live={live}
        vendorId={live ? (profile?.id ?? null) : null}
        defaults={defaults}
        categories={categories}
        cities={cities}
        uploaded={uploaded}
      />
      <StateStrip empty="No verification information yet" error="Couldn’t load verification" />
    </>
  );
}
