import { notFound } from "next/navigation";
import { PageHeader, StateStrip } from "@/components/ui";
import { DataSourceBadge } from "@/components/ui/data-source";
import { Chip, RequestInbox } from "@/components/partner";
import { requestsLoaded } from "@/lib/api/partner";
import { requestById, requestStatusLabel } from "@/lib/mock-partner";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const r = requestById((await params).id);
  return { title: `${r?.event ?? "Request"} · Requests · MEHFLIX` };
}

export default async function RequestPage({ params }: { params: Promise<{ id: string }> }) {
  const r = requestById((await params).id);
  if (!r) notFound();
  const loaded = requestsLoaded(r);
  return (
    <>
      <DataSourceBadge loaded={loaded} />
      <Chip className="mb-4 sm:hidden">{r.status === "new" ? "New request" : requestStatusLabel[r.status]}</Chip>
      <PageHeader
        crumbs={[{ label: "Requests", href: "/partner/requests" }, { label: r.event }]}
        title={<><span className="sm:hidden">{r.event}</span><span className="hidden sm:inline">Requests</span></>}
        subtitle={
          <>
            <span className="sm:hidden">
              {r.client} · {r.city} · {r.guests} guests
            </span>
            <span className="hidden sm:inline">8 open requests · 3 awaiting a reply</span>
          </>
        }
      />
      <RequestInbox selected={r} phoneView="detail" />
      <StateStrip empty="No requests information yet" error="Couldn’t load requests" />
    </>
  );
}
