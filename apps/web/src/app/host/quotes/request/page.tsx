import type { Metadata } from "next";
import { PageHeader, StateStrip } from "@/components/ui";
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

export default async function RequestQuotePage({ searchParams }: { searchParams: Promise<{ vendor?: string }> }) {
  const { vendor } = await searchParams;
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

  return (
    <>
      <ScreenLabel>01 / Request a quote</ScreenLabel>
      <PageHeader
        crumbs={[{ label: "Quotes", href: "/host/quotes" }, { label: "Request a quote" }]}
        title="Request a quote"
        subtitle={`Brand Futures 2027 · ${categoryName}`}
      />
      <RequestForm vendors={options} initialSelected={initial} sessions={sessions} city="Islamabad" />
      <StateStrip empty="No vendors selected" error="Couldn’t load shortlist" />
    </>
  );
}
