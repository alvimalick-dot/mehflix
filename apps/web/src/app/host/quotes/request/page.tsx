import type { Metadata } from "next";
import { ButtonLink, EmptyState, PageHeader, StateStrip } from "@/components/ui";
import { DataSourceBadge } from "@/components/ui/data-source";
import { getRequestContext, type RequestContext } from "@/lib/api/host";
import { load } from "@/lib/api/load";
import { ScreenLabel } from "@/components/host-quotes/bits";
import { RequestForm, type SessionNeed, type VendorOption } from "@/components/host-quotes/request-form";
import { vendorBySlug, vendors } from "@/lib/mock";

export const metadata: Metadata = { title: "Request a quote · MEHFLIX" };

const tierLabel = { listed: "Listed", verified: "Verified", trusted: "Trusted" } as const;

const sessions: SessionNeed[] = [
  {
    id: "keynote",
    activity: "Keynote",
    when: "18 February, 10 AM",
    whenShort: "18 Feb",
    text: "Two wireless microphones and PA for 220 guests.",
  },
  {
    id: "networking",
    activity: "Networking",
    when: "18 February, 6 PM",
    whenShort: "18 Feb",
    text: "Warm stage wash and background sound.",
  },
];

function demoContext(vendor?: string): RequestContext {
  const picked = vendor ? vendorBySlug(vendor) : undefined;

  // Shortlist: the picked vendor's category, else sound & lights + event production.
  const category = picked?.categorySlug ?? "sound-and-lights";
  const pool = vendors.filter((v) => v.categorySlug === category);
  if (picked && !pool.includes(picked)) pool.unshift(picked);

  const options: VendorOption[] = pool.map((v) => ({
    slug: v.slug,
    name: v.name,
    tierLabel: tierLabel[v.tier],
    category: v.category,
  }));
  const initial = picked ? [picked.slug] : ["sonic-craft-pk", "stagecraft-lahore"].filter((s) => pool.some((v) => v.slug === s));
  const categoryName = picked?.category ?? "Sound & lights";
  return { eventId: null, eventName: "Brand Futures 2027", city: "Islamabad", categoryName, options, initial, sessions };
}

export default async function RequestQuotePage({ searchParams }: { searchParams: Promise<{ vendor?: string; event?: string }> }) {
  const { vendor, event } = await searchParams;
  const loaded = await load(() => getRequestContext(vendor, event), () => demoContext(vendor), { needsAuth: true });
  const ctx = loaded.data;
  const live = loaded.source === "api";

  return (
    <>
      <DataSourceBadge loaded={loaded} />
      <ScreenLabel>01 / Request a quote</ScreenLabel>
      <PageHeader
        crumbs={[{ label: "Quotes", href: "/host/quotes" }, { label: "Request a quote" }]}
        title="Request a quote"
        subtitle={`${ctx.eventName} · ${ctx.categoryName}`}
      />
      {live && ctx.sessions.length === 0 ? (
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
          live={live}
          eventName={ctx.eventName}
        />
      )}
      <StateStrip empty="No vendors selected" error="Couldn’t load shortlist" />
    </>
  );
}
