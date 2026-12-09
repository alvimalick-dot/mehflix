import { redirect } from "next/navigation";
import { StateStrip } from "@/components/ui";
import { DataSourceBadge } from "@/components/ui/data-source";
import { ListingEditor } from "@/components/partner/listing-editor";
import { load } from "@/lib/api/load";
import { demoProfile, getMyVendor, verificationLabel } from "@/lib/api/partner";

export const metadata = { title: "Listing & packages · Partner workspace · MEHFLIX" };

export default async function ListingPage() {
  const loaded = await load(getMyVendor, demoProfile, { needsAuth: true });
  if (!loaded.data) redirect("/partner/onboarding");
  const p = loaded.data;
  const live = loaded.source === "api";
  const cities = typeof p.fields.serviceCities === "string" ? p.fields.serviceCities : p.city;
  return (
    <>
      <DataSourceBadge loaded={loaded} />
      <ListingEditor
        live={live}
        vendorId={p.id}
        profile={{
          name: p.name,
          status: live ? verificationLabel[p.verification] : "Verified",
          category: p.category,
          cities,
          description: p.description,
        }}
        packages={p.packages}
        media={p.media}
      />
      <StateStrip empty="No listing & packages information yet" error="Couldn’t load listing & packages" />
    </>
  );
}
