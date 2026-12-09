import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { ListingEditor } from "@/components/partner/listing-editor";
import { loadOrError } from "@/lib/api/load";
import { getMyVendor, verificationLabel } from "@/lib/api/partner";

export const metadata = { title: "Listing & packages · Partner workspace · MEHFLIX" };

export default async function ListingPage() {
  const loaded = await loadOrError(getMyVendor, { signInNext: "/partner/listing" });
  if (!loaded.ok) {
    return (
      <>
        <PageHeader crumbs={[{ label: "Listing" }, { label: "Partner" }]} title="Listing & packages" />
        <LoadError message={loaded.message} retryHref="/partner/listing" />
      </>
    );
  }
  if (!loaded.data) redirect("/partner/onboarding");
  const p = loaded.data;
  const cities = typeof p.fields.serviceCities === "string" ? p.fields.serviceCities : p.city;
  return (
    <ListingEditor
      vendorId={p.id}
      profile={{
        name: p.name,
        status: verificationLabel[p.verification],
        category: p.category,
        cities,
        description: p.description,
      }}
      packages={p.packages}
      media={p.media}
    />
  );
}
