import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/ui";
import { LoadError } from "@/components/partner/load-error";
import { getManagedVendorRequests, loadOrError } from "@/lib/api/vendor-portal";

export const metadata = { title: "Requests from Mehflix · Partner workspace · MEHFLIX" };

const filters = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "declined", label: "Declined" },
] as const;

export default async function RequestsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const query = await searchParams;
  const status = filters.some((filter) => filter.value === query.status) ? query.status! : "all";
  const result = await loadOrError(() => getManagedVendorRequests(status));
  if (!result.ok) {
    return (
      <>
        <PageHeader crumbs={[{ label: "Requests from Mehflix" }, { label: "Partner" }]} title="Requests from Mehflix" />
        <LoadError message={result.error} />
      </>
    );
  }
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Requests from Mehflix" }, { label: "Partner" }]}
        title="Requests from Mehflix"
        subtitle="The Mehflix team coordinates every event and vendor response."
      />
      <>
          <nav aria-label="Request status" className="mb-5 flex flex-wrap gap-2">
            {filters.map((filter) => (
              <Link
                key={filter.value}
                href={`/partner/requests?status=${filter.value}`}
                aria-current={status === filter.value ? "page" : undefined}
                className={`inline-flex min-h-11 items-center border px-4 text-sm font-bold ${status === filter.value ? "border-ink bg-ink text-white" : "border-line bg-white"}`}
              >
                {filter.label}
              </Link>
            ))}
          </nav>
          {result.data.length === 0 ? (
            <EmptyState title="No requests yet" body="When the Mehflix team needs your availability or vendor cost, the request will appear here." />
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {result.data.map((request) => (
                <li key={request.itemId}>
                  <Link href={`/partner/requests/${request.itemId}`} className="block h-full border border-line bg-white p-4 hover:border-ink">
                    <p className="font-bold">{request.eventType?.name ?? "Event"} · {request.session?.name ?? "Session"}</p>
                    <p className="mt-1 text-sm text-muted">
                      {request.session ? new Date(request.session.startsAt).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" }) : "Date to be confirmed"}
                      {request.city ? ` · ${request.city}` : ""}
                      {request.guestCount ? ` · ${request.guestCount} guests` : ""}
                    </p>
                    <p className="mt-3 text-sm">Customer: {request.customerFirstName ?? "Customer"} · {request.vendorStatus}</p>
                    <p className="mt-1 text-xs text-muted">Coordinated by Mehflix · Plan {request.planStatus.replaceAll("_", " ")}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
      </>
    </>
  );
}
