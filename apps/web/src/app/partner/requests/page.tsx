import { PageHeader, StateStrip } from "@/components/ui";
import { RequestInbox } from "@/components/partner";
import { partnerRequests } from "@/lib/mock-partner";

export const metadata = { title: "Requests · Partner workspace · MEHFLIX" };

export default function RequestsPage() {
  const open = partnerRequests.length + 5;
  const awaiting = partnerRequests.filter((r) => r.status === "new").length + 1;
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Requests" }, { label: "Partner" }]}
        title="Requests"
        subtitle={`${open} open requests · ${awaiting} awaiting a reply`}
      />
      <RequestInbox selected={partnerRequests[0]!} phoneView="list" />
      <StateStrip empty="No requests information yet" error="Couldn’t load requests" />
    </>
  );
}
