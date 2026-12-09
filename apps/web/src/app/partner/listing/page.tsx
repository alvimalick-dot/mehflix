import { StateStrip } from "@/components/ui";
import { ListingEditor } from "@/components/partner/listing-editor";

export const metadata = { title: "Listing & packages · Partner workspace · MEHFLIX" };

export default function ListingPage() {
  return (
    <>
      <ListingEditor />
      <StateStrip empty="No listing & packages information yet" error="Couldn’t load listing & packages" />
    </>
  );
}
