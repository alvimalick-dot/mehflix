import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { loadHostEvent } from "@/lib/api/host";

export const metadata: Metadata = { title: "Show-day" };

/** Show-day mode needs live cue tracking, which the API doesn't provide yet. */
export default async function ShowDayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const loaded = await loadHostEvent(id);
  if (loaded.ok && !loaded.data) notFound();
  const event = loaded.ok ? loaded.data!.event : null;
  const back = `/host/events/${id}`;

  return (
    <div>
      <PageHeader
        crumbs={[{ label: "My events", href: "/host/events" }, ...(event ? [{ label: event.name, href: back }] : []), { label: "Show-day" }]}
        title="Show-day"
        subtitle={event ? `${event.name} · ${event.city}` : undefined}
      />
      {!loaded.ok ? (
        <LoadError message={loaded.message} retryHref={`${back}/show-day`} />
      ) : (
        <EmptyState
          title="Show-day mode isn’t available yet"
          body="Live cue tracking for the event day is coming soon. Your run sheet has every call time in the meantime."
          action={<ButtonLink href={back}>Back to run sheet</ButtonLink>}
        />
      )}
    </div>
  );
}
