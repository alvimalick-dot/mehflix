import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { loadHostEvent } from "@/lib/api/host";

export const metadata: Metadata = { title: "Vendor call sheets" };

/** Call sheets have no API yet, so there is nothing real to show. */
export default async function CallSheetsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const loaded = await loadHostEvent(id);
  if (loaded.ok && !loaded.data) notFound();
  const event = loaded.ok ? loaded.data!.event : null;
  const back = `/host/events/${id}`;

  return (
    <div>
      <PageHeader
        crumbs={[
          { label: "My events", href: "/host/events" },
          ...(event ? [{ label: event.name, href: back }] : []),
          { label: "Vendor call sheets" },
        ]}
        title="Vendor call sheets"
        subtitle={event?.name}
      />
      {!loaded.ok ? (
        <LoadError message={loaded.message} retryHref={`${back}/call-sheets`} />
      ) : (
        <EmptyState
          title="No call sheets yet"
          body="Call sheets for booked vendors are coming soon. Your run sheet lists every call time and booking."
          action={<ButtonLink href={back}>Back to run sheet</ButtonLink>}
        />
      )}
    </div>
  );
}
