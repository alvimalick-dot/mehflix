import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { RequestInbox } from "@/components/partner";
import { loadOrError } from "@/lib/api/load";
import { getVendorRequests } from "@/lib/api/partner";

export const metadata = { title: "Requests · Partner workspace · MEHFLIX" };

export default async function RequestsPage() {
  const loaded = await loadOrError(getVendorRequests, { signInNext: "/partner/requests" });
  const header = (subtitle?: string) => <PageHeader crumbs={[{ label: "Requests" }, { label: "Partner" }]} title="Requests" subtitle={subtitle} />;
  if (!loaded.ok) {
    return (
      <>
        {header()}
        <LoadError message={loaded.message} retryHref="/partner/requests" />
      </>
    );
  }
  const requests = loaded.data;
  const awaiting = requests.filter((r) => r.status === "new").length;
  return (
    <>
      {header(`${requests.length} ${requests.length === 1 ? "request" : "requests"} · ${awaiting} awaiting a quote`)}
      <RequestInbox requests={requests} selected={requests[0]} phoneView="list" />
    </>
  );
}
