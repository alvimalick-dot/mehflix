import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { Chip, RequestInbox } from "@/components/partner";
import { loadOrError } from "@/lib/api/load";
import { getVendorRequests } from "@/lib/api/partner";
import { requestStatusLabel } from "@/lib/partner-ui";

export const metadata = { title: "Request · Partner workspace · MEHFLIX" };

export default async function RequestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const loaded = await loadOrError(getVendorRequests, { signInNext: `/partner/requests/${id}` });
  if (!loaded.ok) {
    return (
      <>
        <PageHeader crumbs={[{ label: "Requests", href: "/partner/requests" }, { label: "Request" }]} title="Request" />
        <LoadError message={loaded.message} retryHref={`/partner/requests/${id}`} />
      </>
    );
  }
  const requests = loaded.data;
  const r = requests.find((x) => x.id === id);
  if (!r) notFound();
  const awaiting = requests.filter((x) => x.status === "new").length;
  return (
    <>
      <Chip className="mb-4 sm:hidden">{r.status === "new" ? "New request" : requestStatusLabel[r.status]}</Chip>
      <PageHeader
        crumbs={[{ label: "Requests", href: "/partner/requests" }, { label: r.event }]}
        title={<><span className="sm:hidden">{r.event}</span><span className="hidden sm:inline">Requests</span></>}
        subtitle={
          <>
            <span className="sm:hidden">{r.date}</span>
            <span className="hidden sm:inline">
              {requests.length} {requests.length === 1 ? "request" : "requests"} · {awaiting} awaiting a quote
            </span>
          </>
        }
      />
      <RequestInbox requests={requests} selected={r} phoneView="detail" />
    </>
  );
}
