import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AddLineForm } from "@/components/host/add-line-form";
import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { addLine } from "@/app/actions/host";
import { loadHostEvent } from "@/lib/api/host";
import { loadOrError } from "@/lib/api/load";
import { getCategories } from "@/lib/api/marketplace";

export const metadata: Metadata = { title: "Add a line" };

export default async function AddLinePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [loaded, cats] = await Promise.all([loadHostEvent(id), loadOrError(getCategories)]);
  if (!loaded.ok) {
    return (
      <div>
        <PageHeader crumbs={[{ label: "My events", href: "/host/events" }, { label: "Add a line" }]} title="Add a line" />
        <LoadError message={loaded.message} retryHref={`/host/events/${id}/lines/new`} />
      </div>
    );
  }
  if (!loaded.data) notFound();
  const { event, days } = loaded.data;
  return (
    <div>
      <PageHeader
        crumbs={[
          { label: "My events", href: "/host/events" },
          { label: event.name, href: `/host/events/${event.id}` },
          { label: "Add a line" },
        ]}
        title="Add a line"
        subtitle="Set a call time and the vendor slot you need."
      />
      <AddLineForm
        eventId={event.id}
        days={days}
        slots={cats.ok ? cats.data.map((c) => c.name) : []}
        action={addLine.bind(null, event.id)}
      />
    </div>
  );
}
