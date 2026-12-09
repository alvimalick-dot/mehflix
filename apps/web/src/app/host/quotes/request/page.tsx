import type { Metadata } from "next";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { getRequestContext } from "@/lib/api/host";
import { loadOrError } from "@/lib/api/load";
import { ScreenLabel } from "@/components/host-quotes/bits";
import { RequestForm, type SessionNeed, type VendorOption } from "@/components/host-quotes/request-form";

export const metadata: Metadata = { title: "Request a quote · MEHFLIX" };

export default async function RequestQuotePage({ searchParams }: { searchParams: Promise<{ vendor?: string; event?: string }> }) {
  const { vendor, event } = await searchParams;
  const loaded = await loadOrError(() => getRequestContext(vendor, event), { signInNext: "/host/quotes/request" });
  if (!loaded.ok) {
    return (
      <>
        <PageHeader crumbs={[{ label: "Quotes", href: "/host/quotes" }, { label: "Request a quote" }]} title="Request a quote" />
        <LoadError message={loaded.message} retryHref="/host/quotes/request" />
      </>
    );
  }
  const ctx = loaded.data;

  return (
    <>
      <ScreenLabel>01 / Request a quote</ScreenLabel>
      <PageHeader
        crumbs={[{ label: "Quotes", href: "/host/quotes" }, { label: "Request a quote" }]}
        title="Request a quote"
        subtitle={`${ctx.eventName} · ${ctx.categoryName}`}
      />
      {ctx.sessions.length === 0 ? (
        <EmptyState
          title="Add a session first"
          body="Quote requests are sent for a line on your run sheet. Create an event and add its first line."
          action={<ButtonLink href={ctx.eventId ? `/host/events/${ctx.eventId}/lines/new` : "/host/events/new"}>{ctx.eventId ? "Add a line" : "Create event"}</ButtonLink>}
        />
      ) : (
        <RequestForm
          vendors={ctx.options as VendorOption[]}
          initialSelected={ctx.initial}
          sessions={ctx.sessions as SessionNeed[]}
          city={ctx.city}
          live
          eventName={ctx.eventName}
        />
      )}
    </>
  );
}
