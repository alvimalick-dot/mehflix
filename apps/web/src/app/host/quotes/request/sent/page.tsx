import type { Metadata } from "next";
import { ButtonLink, Display, PageHeader } from "@/components/ui";
import { ScreenLabel, StickyActions } from "@/components/host-quotes/bits";
import { countWord } from "@/lib/mock-host-bookings";

export const metadata: Metadata = { title: "Request sent · MEHFLIX" };

export default async function RequestSentPage({ searchParams }: { searchParams: Promise<{ n?: string; s?: string; event?: string }> }) {
  const { n, s: sessionsParam, event } = await searchParams;
  const count = Math.max(1, Math.min(10, Number(n) || 2));
  const sessions = Math.max(1, Math.min(20, Number(sessionsParam) || 2));
  const eventName = event?.trim().slice(0, 120) || "Brand Futures 2027";
  const heading = count === 1 ? "One vendor can now reply" : `${countWord(count)} vendors can now reply`;

  return (
    <>
      <ScreenLabel>02 / Quote request confirmation</ScreenLabel>
      <PageHeader
        crumbs={[{ label: "Quotes", href: "/host/quotes" }, { label: "Request sent" }]}
        title="Request sent"
        subtitle={eventName}
      />
      <section
        role="status"
        aria-labelledby="sent-title"
        className="mx-auto flex max-w-206.25 flex-col items-center bg-rev-blue px-6 py-12 text-center md:py-14"
      >
        <span aria-hidden className="font-display text-[4rem] leading-none">
          ✓
        </span>
        <Display as="h2" className="mt-6 text-[1.75rem] md:text-[2rem]">
          <span id="sent-title">{heading}</span>
        </Display>
        <p className="mt-4 text-muted tnum">
          {count} {count === 1 ? "vendor" : "vendors"} invited · {sessions} {sessions === 1 ? "session" : "sessions"}. I&rsquo;ll keep their responses together in Quotes.
        </p>
        <ButtonLink href="/host/quotes" className="mt-10 hidden min-w-62 md:inline-flex">
          View quote requests
        </ButtonLink>
      </section>
      <StickyActions className="flex-col md:hidden">
        <ButtonLink href="/host/quotes/compare" variant="secondary">
          Compare quotes
        </ButtonLink>
        <ButtonLink href="/host/quotes">View quote requests</ButtonLink>
      </StickyActions>
    </>
  );
}
