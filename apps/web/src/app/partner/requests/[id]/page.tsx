import { EmptyState, PageHeader } from "@/components/ui";
import { LoadError } from "@/components/partner/load-error";
import { VendorRequestResponse } from "@/components/partner/vendor-request-response";
import { getManagedVendorRequest, loadOrError } from "@/lib/api/vendor-portal";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return { title: `Mehflix request · ${id.slice(0, 8)} · MEHFLIX` };
}

export default async function RequestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await loadOrError(() => getManagedVendorRequest(id));
  if (!result.ok) return <LoadError message={result.error} />;
  return (
    <>
          <PageHeader
            crumbs={[{ label: "Requests from Mehflix", href: "/partner/requests" }, { label: result.data.eventType?.name ?? "Request" }]}
            title={result.data.eventType?.name ?? "Event request"}
            subtitle={`${result.data.customerFirstName ?? "Customer"} · ${result.data.city ?? "Location to be confirmed"} · ${result.data.guestCount ?? "Guest count to be confirmed"} guests`}
          />
          <div className="grid items-start gap-5 lg:grid-cols-[1.2fr_1fr]">
            <section className="flex flex-col gap-4">
              <div className="border border-line bg-white p-4">
                <h2 className="font-bold">Event details</h2>
                <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  <div><dt className="text-muted">Session</dt><dd>{result.data.session?.name ?? "Event session"}</dd></div>
                  <div><dt className="text-muted">Date and time</dt><dd>{result.data.session ? new Date(result.data.session.startsAt).toLocaleString("en-PK", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Karachi" }) : "To be confirmed"}</dd></div>
                  <div><dt className="text-muted">Package</dt><dd>{result.data.package?.name ?? "No package selected"}</dd></div>
                  <div><dt className="text-muted">Coordinator</dt><dd>{result.data.coordinatorName ?? "Mehflix team"}</dd></div>
                </dl>
                <h3 className="mt-5 text-sm font-bold">Notes for your service</h3>
                <p className="mt-1 whitespace-pre-wrap text-sm text-muted">{result.data.customerNotes || "No additional notes."}</p>
              </div>
              {result.data.vendorCostMinor && (
                <p className="text-sm">Vendor cost recorded: PKR {Math.round(Number(result.data.vendorCostMinor) / 100).toLocaleString("en-PK")}</p>
              )}
            </section>
            <VendorRequestResponse
              itemId={result.data.itemId}
              currentCostMinor={result.data.vendorCostMinor}
              readOnly={
                result.data.vendorStatus === "replaced" ||
                !["submitted", "in_review", "proposal_sent", "negotiating"].includes(result.data.planStatus)
              }
            />
          </div>
          {result.data.vendorStatus === "replaced" && (
            <EmptyState className="mt-5" title="This request was replaced" body="The Mehflix team has replaced this item with another vendor." />
          )}
    </>
  );
}
