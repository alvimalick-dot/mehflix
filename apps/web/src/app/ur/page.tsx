import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { buttonClass } from "@/components/ui";
import { UrRunSheet, UrStateStrip, UrTrustBand } from "@/components/urdu/parts";
import { UrduShell, UrHeading } from "@/components/urdu/shell";
import { cn } from "@/lib/cn";
import { ur, urNum, vendorUr } from "@/lib/i18n-ur";
import { vendors } from "@/lib/mock";

export const metadata: Metadata = {
  title: "محفلکس — پورا ایونٹ ایک رن شیٹ پر",
  alternates: { languages: { en: "/", ur: "/ur" } },
};

export default function UrduLandingPage() {
  const t = ur.landing;
  const featured = vendors.slice(0, 2);
  return (
    <UrduShell>
      <div className="flex flex-col gap-8 md:gap-10">
        {/* Hero: run sheet on the right (start), headline on the left */}
        <section className="grid items-start gap-6 lg:grid-cols-[1.55fr_1fr] lg:gap-14">
          <UrRunSheet className="order-2 lg:order-1" />
          <div className="order-1 lg:order-2 lg:pt-2">
            <UrHeading as="h1" className="text-[1.9rem] leading-[2.1] md:text-[2.6rem] md:leading-[2] xl:text-[2.9rem]">
              <span className="md:hidden">{t.titleMobile}</span>
              <span className="hidden md:inline">{t.title}</span>
            </UrHeading>
            <p className="mt-3 max-w-md text-muted md:mt-5 md:text-lg">
              <span className="md:hidden">{t.leadMobile}</span>
              <span className="hidden md:inline">{t.lead}</span>
            </p>
            <Link href="/host/events/new" className={buttonClass("primary", "lg", "mt-3 w-full max-w-54 md:mt-7")}>
              {t.cta}
            </Link>
          </div>
        </section>

        {/* Three steps */}
        <ol className="hidden gap-3 border-y-[1.5px] border-ink py-2.5 md:grid md:grid-cols-3">
          {t.steps.map((s, i) => (
            <li key={s}>
              {urNum(i + 1)}۔ {s}
            </li>
          ))}
        </ol>

        {/* Event types */}
        <section aria-labelledby="ur-types" className="-mt-3 md:-mt-6">
          <UrHeading id="ur-types" className="text-[1.6rem] md:text-[1.75rem]">
            {t.eventTypes}
          </UrHeading>
          <ul className="grid grid-cols-4 gap-2 md:grid-cols-5 md:gap-3">
            {t.types.map((type, i) => (
              <li key={type} className={cn(i >= 3 && "hidden md:block")}>
                <Link
                  href="/search"
                  aria-current={i === 0 ? "true" : undefined}
                  className={cn(
                    "flex min-h-11 items-center justify-center border-[1.5px] border-ink px-2 text-sm md:justify-start md:px-3 md:text-base",
                    i === 0 ? "bg-rev-blue" : "bg-white hover:bg-paper",
                  )}
                >
                  {type}
                </Link>
              </li>
            ))}
            <li className="md:hidden">
              <Link
                href="/search"
                className="flex min-h-11 items-center justify-center border-[1.5px] border-ink bg-white px-2 text-sm"
              >
                {t.more}
              </Link>
            </li>
          </ul>
        </section>

        {/* Featured + trust */}
        <section className="grid gap-5 border-t-[1.5px] border-ink pt-2 md:border-t-0 md:pt-0 lg:grid-cols-[1.45fr_1fr]">
          <div className="md:border-[1.5px] md:border-ink md:bg-white md:p-3 md:ps-5">
            <UrHeading className="text-[1.6rem] md:text-[1.75rem]">
              <span className="md:hidden">{t.featuredMobile}</span>
              <span className="hidden md:inline">{t.featured}</span>
            </UrHeading>
            <ul className="mt-1 grid gap-4 sm:grid-cols-2">
              {featured.map((v) => {
                const u = vendorUr[v.slug];
                return (
                  <li key={v.slug}>
                    <Link href={`/ur/vendors/${v.slug}`} className="group flex items-center justify-between gap-3">
                      <span>
                        <span className="block text-lg group-hover:underline">{u?.name ?? v.name}</span>
                        <span className="text-sm text-muted md:text-[15px]">
                          {u?.city ?? v.city} · {u?.category ?? v.category}
                        </span>
                      </span>
                      <Image
                        src={v.image}
                        alt=""
                        width={116}
                        height={84}
                        className="h-18 w-25 shrink-0 object-cover md:h-21 md:w-29"
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="hidden border-[1.5px] border-ink bg-white p-3 ps-5 md:block">
            <UrHeading className="text-[1.6rem] md:text-[1.75rem]">{t.trust}</UrHeading>
            <div className="mt-1 flex flex-wrap gap-2">
              <UrTrustBand tier="listed" size="sm" />
              <UrTrustBand tier="verified" size="sm" />
              <UrTrustBand tier="trusted" size="sm" />
            </div>
            <p className="mt-4 text-muted">{t.trustBody}</p>
          </div>
        </section>

        {/* Company events */}
        <section className="hidden flex-wrap items-center justify-between gap-4 border-t-[1.5px] border-ink pt-3 md:flex">
          <div>
            <UrHeading className="text-[1.75rem]">{t.company}</UrHeading>
            <p className="text-muted">{t.companyBody}</p>
          </div>
          <Link href="/partner/onboarding" className={buttonClass("secondary", "lg", "min-w-56")}>
            {ur.nav.listBusiness}
          </Link>
        </section>
        <Link href="/partner/onboarding" className="-mt-2 font-bold text-gel hover:underline md:hidden">
          {ur.nav.listBusiness} <span aria-hidden>←</span>
        </Link>

        <UrStateStrip className="mt-2" />
      </div>
    </UrduShell>
  );
}
