import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AddLineForm } from "@/components/host/add-line-form";
import { PageHeader } from "@/components/ui";
import { DataSourceBadge } from "@/components/ui/data-source";
import { addLine } from "@/app/actions/host";
import { loadHostEvent } from "@/lib/api/host";

export const metadata: Metadata = { title: "Add a line" };

export default async function AddLinePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const loaded = await loadHostEvent(id);
  if (!loaded.data) notFound();
  const { event, live, days } = loaded.data;
  return (
    <div>
      <DataSourceBadge loaded={loaded} />
      <PageHeader
        crumbs={[
          { label: "My events", href: "/host/events" },
          { label: event.name, href: `/host/events/${event.id}` },
          { label: "Add a line" },
        ]}
        title="Add a line"
        subtitle="Set a call time and the vendor slot you need."
      />
      <AddLineForm eventId={event.id} days={days} action={live ? addLine.bind(null, event.id) : undefined} />
    </div>
  );
}
