import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StateLinks } from "@/components/showday";
import { VendorAckView } from "@/components/showday/vendor-view";
import { callSheetById, revisionOf } from "@/lib/mock-showday";

export const metadata: Metadata = { title: "Call sheet" };

export default async function PartnerCallSheetPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ state?: string }>;
}) {
  const { id } = await params;
  const { state } = await searchParams;
  const sheet = callSheetById(id);
  if (!sheet || sheet.vendorSlug !== "sonic-craft-pk") notFound();

  const revision = revisionOf(sheet);
  const acknowledged = state === "acknowledged";
  const href = `/partner/call-sheets/${id}`;

  return (
    <div>
      <VendorAckView
        sheet={sheet}
        revision={revision}
        acknowledged={acknowledged}
        ackHref={`${href}?state=acknowledged`}
        back={{ href: "/partner/call-sheets", label: "Call sheets" }}
        done={
          revision.change
            ? { href: `/print/call-sheet/${id}?rev=${revision.n}&from=partner`, label: "Print call sheet" }
            : { href: "/partner/call-sheets", label: "Back to call sheets" }
        }
        printHref={`/print/call-sheet/${id}?rev=${revision.n}&from=partner`}
      />
      {revision.change && (
        <StateLinks
          label="Call sheet states"
          active={acknowledged ? "acknowledged" : "requested"}
          items={[
            { key: "requested", label: "Acknowledgement requested", href },
            { key: "acknowledged", label: "Revision acknowledged", href: `${href}?state=acknowledged` },
          ]}
        />
      )}
    </div>
  );
}
