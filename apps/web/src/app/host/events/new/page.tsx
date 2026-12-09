import type { Metadata } from "next";
import { EventWizard } from "@/components/host/event-wizard";

export const metadata: Metadata = { title: "Create an event" };

export default async function NewEventPage({ searchParams }: { searchParams: Promise<{ step?: string }> }) {
  const { step } = await searchParams;
  const n = Number(step);
  const initial = Number.isFinite(n) && n >= 1 ? Math.min(n, 5) - 1 : 0;
  return <EventWizard key={initial} initialStep={initial} />;
}
