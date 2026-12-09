import type { Metadata } from "next";
import { EventWizard } from "@/components/host/event-wizard";
import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { loadOrError } from "@/lib/api/load";
import { getCities, getEventTypes } from "@/lib/api/marketplace";

export const metadata: Metadata = { title: "Create an event" };

export default async function NewEventPage({ searchParams }: { searchParams: Promise<{ step?: string }> }) {
  const { step } = await searchParams;
  const n = Number(step);
  const initial = Number.isFinite(n) && n >= 1 ? Math.min(n, 5) - 1 : 0;
  const options = await loadOrError(() => Promise.all([getEventTypes(), getCities()]));
  if (!options.ok) {
    return (
      <div>
        <PageHeader crumbs={[{ label: "My events", href: "/host/events" }, { label: "Create event" }]} title="Create an event" />
        <LoadError message={options.message} retryHref="/host/events/new" />
      </div>
    );
  }
  const [types, cities] = options.data;
  return (
    <EventWizard
      key={initial}
      initialStep={initial}
      eventTypes={types.map((t) => ({ value: t.code, label: t.name, description: t.description ?? undefined }))}
      cities={cities.map((c) => ({ value: c.slug, label: c.name }))}
    />
  );
}
