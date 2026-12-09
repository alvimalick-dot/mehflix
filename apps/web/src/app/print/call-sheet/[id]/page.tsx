import type { Metadata } from "next";
import { ButtonLink, EmptyState } from "@/components/ui";

export const metadata: Metadata = { title: "Call sheet" };

/** Printable call sheets need call-sheet data, which the API doesn't provide yet. */
export default async function PrintCallSheetPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { from } = await searchParams;
  return (
    <div className="mx-auto max-w-300 px-5 py-8 md:px-10 md:py-14">
      <EmptyState
        title="Call sheet not available"
        body="Printable call sheets are coming soon."
        action={<ButtonLink href={from === "partner" ? "/partner/bookings" : "/host/events"}>Back</ButtonLink>}
      />
    </div>
  );
}
