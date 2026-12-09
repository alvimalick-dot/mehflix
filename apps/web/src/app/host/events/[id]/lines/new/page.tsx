import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AddLineForm } from "@/components/host/add-line-form";
import { PageHeader } from "@/components/ui";
import { eventById } from "@/lib/mock";

export const metadata: Metadata = { title: "Add a line" };

export default async function AddLinePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const event = eventById(id);
  if (!event) notFound();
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
      <AddLineForm eventId={event.id} />
    </div>
  );
}
