import Image from "next/image";
import Link from "next/link";
import { Dot } from "@/components/ui";
import { pkr } from "@/lib/cn";
import type { Vendor } from "@/lib/types/vendor";

const tierLabel = { listed: "Listed", verified: "Verified", trusted: "Trusted" } as const;

/** "From PKR 250,000", or "Price on request" when no package has a fixed price. */
export function priceFrom(vendor: Pick<Vendor, "from">) {
  return vendor.from > 0 ? `From ${pkr(vendor.from)}` : "Price on request";
}

/** Photo card used on category landing and the grid view of search. */
export function VendorCard({ vendor, headingLevel = "h3" }: { vendor: Vendor; headingLevel?: "h2" | "h3" }) {
  const H = headingLevel;
  return (
    <article className="group relative flex h-full flex-col border border-line bg-white hover:border-ink">
      <Image
        src={vendor.image}
        alt=""
        width={640}
        height={266}
        sizes="(min-width: 1024px) 400px, 100vw"
        className="aspect-[12/5] w-full object-cover"
      />
      <div className="flex flex-1 flex-col p-4">
        <H className="font-display text-[1.4rem] leading-tight">
          <Link href={`/vendors/${vendor.slug}`} className="after:absolute after:inset-0 group-hover:underline">
            {vendor.name}
          </Link>
        </H>
        <p className="mt-2 text-sm text-muted tnum">
          <span aria-label={`Rated ${vendor.rating} out of 5`}>
            <span aria-hidden>★</span> {vendor.rating.toFixed(1)}
          </span>
          <Dot />
          {tierLabel[vendor.tier]}
          <Dot />
          {vendor.city}
        </p>
        <p className="mt-3 font-bold tnum">{priceFrom(vendor)}</p>
      </div>
    </article>
  );
}

/** Compact row card for mobile search results. */
export function VendorRowCard({ vendor }: { vendor: Vendor }) {
  return (
    <article className="group relative flex border border-line bg-white hover:border-ink">
      <Image src={vendor.image} alt="" width={104} height={104} className="w-26 shrink-0 self-stretch object-cover" />
      <div className="min-w-0 p-3.5">
        <h3 className="text-lg font-bold leading-tight">
          <Link href={`/vendors/${vendor.slug}`} className="after:absolute after:inset-0 group-hover:underline">
            {vendor.name}
          </Link>
        </h3>
        <p className="mt-1.5 text-sm text-muted tnum">
          <span aria-label={`Rated ${vendor.rating} out of 5`}>
            <span aria-hidden>★</span> {vendor.rating.toFixed(1)}
          </span>
          <Dot />
          {tierLabel[vendor.tier]}
          <Dot />
          {vendor.category}
        </p>
        <p className="mt-2.5 text-sm font-bold tnum">{priceFrom(vendor)}</p>
      </div>
    </article>
  );
}
