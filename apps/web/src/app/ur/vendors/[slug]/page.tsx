import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonClass } from "@/components/ui";
import { UrStateStrip, UrTrustBand } from "@/components/urdu/parts";
import { UrduShell, UrHeading } from "@/components/urdu/shell";
import { cn, pkr } from "@/lib/cn";
import { ur, urNum, vendorUr } from "@/lib/i18n-ur";
import { vendorBySlug, vendors } from "@/lib/mock";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return vendors.map((v) => ({ slug: v.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const v = vendorBySlug(slug);
  if (!v) return { title: ur.vendor.notFound };
  return {
    title: vendorUr[slug]?.name ?? v.name,
    alternates: { languages: { en: `/vendors/${slug}`, ur: `/ur/vendors/${slug}` } },
  };
}

const days = [15, 16, 17, 18, 19, 20, 21];
const bookedDay = 18;

/** Section: heading outside the box on mobile, inside a card on desktop (per the two boards). */
function DetailSection({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("md:border md:border-line md:bg-white md:p-5 md:pt-3", className)}>
      <UrHeading as="h2" className="mb-1 text-lg font-normal md:mb-0 md:text-[1.6rem] md:font-bold">
        {title}
      </UrHeading>
      <div className="border border-line bg-white p-4 md:border-0 md:p-0">{children}</div>
    </section>
  );
}

export default async function UrduVendorPage({ params }: Props) {
  const { slug } = await params;
  const v = vendorBySlug(slug);
  if (!v) notFound();
  const u = vendorUr[slug];
  const name = u?.name ?? v.name;
  const quoteHref = `/host/events/new?vendor=${v.slug}`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${name} — MEHFLIX`)}`;

  return (
    <UrduShell tabBar={false} mobileBottomPad="pb-24">
      <div className="grid items-start gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Gallery + identity (right / start column) */}
        <div className="flex flex-col">
          <div className="relative">
            <Image
              src={v.image}
              alt={name}
              width={1320}
              height={480}
              priority
              className="aspect-[3/2] w-full object-cover md:aspect-[880/318]"
            />
            {/* Gallery position chip (the source photo no longer has one baked in). */}
            <span className="absolute bottom-3 inset-e-3 inline-flex min-h-8 items-center bg-ink px-3 text-xs font-bold text-white tnum">
              <bdi>01 / 04</bdi>
              <span className="sr-only"> {ur.vendor.gallery}</span>
            </span>
          </div>

          <UrTrustBand tier={v.tier} className="mt-2 self-start md:mt-5" />
          <UrHeading as="h1" className="mt-3 text-[2rem] leading-[2.1] md:mt-5 md:text-[2.75rem] md:leading-[2.2]">
            {name}
          </UrHeading>
          <p className="mt-1 text-[15px] text-muted md:mt-2 md:text-lg">
            {u?.city ?? v.city}، <span className="sr-only">{ur.vendor.reviews}: </span>
            {urNum(v.rating.toFixed(1))} {ur.vendor.stars}، {urNum(v.reviews)} {ur.vendor.reviews}
          </p>

          <div className="mt-5 grid gap-5 md:mt-12 md:grid-cols-3 md:gap-5">
            <DetailSection title={ur.vendor.packages}>
              <p className="md:mt-1">{u?.packageName ?? v.blurb}</p>
              <p className="mt-2 font-bold tnum md:mt-3 md:text-sm md:font-normal md:text-muted">
                <span dir="ltr">{pkr(v.from)}</span>
              </p>
            </DetailSection>

            <DetailSection title={ur.vendor.availability}>
              <p className="hidden md:mt-1 md:block">{u?.month ?? "Feb 2027"}</p>
              <ul dir="ltr" className="flex justify-between gap-1 text-sm font-bold tnum md:mt-3 md:font-normal md:text-muted" aria-label={u?.month}>
                {days.map((d) => (
                  <li key={d} className="flex">
                    <span
                      className={cn(
                        "inline-flex h-7 min-w-7 items-center justify-center rounded-full font-sans",
                        d === bookedDay && "bg-ink text-white",
                      )}
                    >
                      {d}
                      <span className="sr-only">{d === bookedDay ? ` ${ur.vendor.booked}` : ` ${ur.vendor.available}`}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </DetailSection>

            <DetailSection title={ur.vendor.reviews}>
              <p className="md:mt-1">{u?.reviewer}</p>
              <p className="mt-1 text-sm text-muted md:mt-3">{u?.review ?? v.blurb}</p>
            </DetailSection>
          </div>
        </div>

        {/* Price card (left / end column on desktop) */}
        <aside
          aria-label={ur.vendor.startingPrice}
          className="hidden border border-line bg-white p-5 md:block lg:sticky lg:top-6 lg:row-start-1 lg:col-start-2"
        >
          <p className="text-sm">{ur.vendor.startingPrice}</p>
          <p lang="en" dir="ltr" className="mt-1 font-display text-[2.25rem] tnum">
            <span dir="ltr">{pkr(v.from)}</span>
          </p>
          <p className="mt-2 text-[15px] text-muted">{ur.vendor.advanceProtected}</p>
          <Link href={quoteHref} className={buttonClass("primary", "md", "mt-4 w-full text-base font-normal")}>
            {ur.vendor.requestQuote}
          </Link>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClass("secondary", "md", "mt-3 w-full text-base font-normal")}
          >
            {ur.vendor.whatsapp}
          </a>
        </aside>
      </div>

      <UrStateStrip className="mt-12" />

      {/* Mobile sticky action bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex gap-3 border-t border-line bg-white p-4 md:hidden">
        <Link href={quoteHref} className={buttonClass("primary", "md", "flex-1 text-base font-normal")}>
          {ur.vendor.requestQuote}
        </Link>
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClass("secondary", "md", "flex-1 text-base font-normal")}
        >
          {ur.vendor.whatsapp}
        </a>
      </div>
    </UrduShell>
  );
}
