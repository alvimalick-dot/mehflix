import { LoadError } from "@/components/partner/load-error";
import { ListingEditor } from "@/components/partner/listing-editor";
import { getVendorProfile, loadOrError } from "@/lib/api/vendor-portal";

export const metadata = { title: "Listing & packages · Partner workspace · MEHFLIX" };

export default async function ListingPage() {
  const result = await loadOrError(getVendorProfile);
  if (!result.ok) return <LoadError message={result.error} />;
  return <ListingEditor profile={result.data} />;
}
