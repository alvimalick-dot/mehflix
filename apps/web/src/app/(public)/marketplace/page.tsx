import Image from "next/image";
import Link from "next/link";
import { ButtonLink, Display, EmptyState, TrustBand } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { VendorCard } from "@/components/public/vendor-card";
import { loadOrError } from "@/lib/api/load";
import { getCategories, getEventTypes, searchVendors } from "@/lib/api/marketplace";
import { categoryCopy } from "@/lib/content/categories";

export default async function MarketplacePage() {
  const [cats, types, featured] = await Promise.all([
    loadOrError(getCategories),
    loadOrError(getEventTypes),
    loadOrError(async () => (await searchVendors({ sort: "rating", page: 1, pageSize: 3 })).items),
  ]);

  return (
    <div className="flex flex-col gap-10">
      <section>
        <Display className="text-[2.75rem] leading-[1.02] md:text-[4rem]">Find vendors for any event.</Display>
        <p className="mt-5 max-w-xl text-lg text-muted">
          Venues, catering, decor, sound, photographers and more for weddings, birthdays, company events and concerts.
        </p>
        <ButtonLink href="/search" size="lg" className="mt-7">
          Search all vendors
        </ButtonLink>
      </section>

      {/* Categories */}
      <section aria-labelledby="categories">
        <Display as="h2" className="text-[1.75rem]">
          <span id="categories">Categories</span>
        </Display>
        {!cats.ok ? (
          <LoadError className="mt-4" message={cats.message} retryHref="/marketplace" />
        ) : cats.data.length === 0 ? (
          <EmptyState className="mt-4" title="No categories yet" body="Categories appear here once the Mehflix team enables them." />
        ) : (
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {cats.data.map((c) => {
              const copy = categoryCopy(c.uiSlug, c.name);
              return (
                <li key={c.slug}>
                  <Link href={`/browse/${c.uiSlug}`} className="group block border border-line bg-white hover:border-ink">
                    <Image src={copy.hero} alt="" width={400} height={160} className="aspect-[5/2] w-full object-cover" />
                    <span className="block p-3">
                      <span className="block font-bold group-hover:underline">{copy.name}</span>
                      <span className="mt-1 block text-sm text-muted">{c.description ?? copy.intro}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Event types */}
      {types.ok && types.data.length > 0 && (
        <section aria-labelledby="types">
          <Display as="h2" className="text-[1.75rem]">
            <span id="types">Event types</span>
          </Display>
          <ul className="mt-4 flex flex-wrap gap-3">
            {types.data.map((t) => (
              <li key={t.code}>
                <Link href="/search" className="flex min-h-11 items-center border-[1.5px] border-ink bg-white px-3 font-bold hover:bg-paper">
                  {t.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Featured */}
      <section aria-labelledby="featured">
        <Display as="h2" className="text-[1.75rem]">
          <span id="featured">Top-rated vendors</span>
        </Display>
        {!featured.ok ? (
          <LoadError className="mt-4" message={featured.message} retryHref="/marketplace" />
        ) : featured.data.length === 0 ? (
          <EmptyState className="mt-4" title="No vendors listed yet" body="Verified vendors appear here as soon as they’re approved." />
        ) : (
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.data.map((v) => (
              <li key={v.slug}>
                <VendorCard vendor={v} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Trust + vendors */}
      <section className="flex flex-wrap items-center justify-between gap-4 border-t-[1.5px] border-ink pt-5">
        <div>
          <Display as="h2" className="text-[1.75rem]">
            Every vendor is checked
          </Display>
          <div className="mt-3 flex flex-wrap gap-3">
            <TrustBand tier="listed" size="sm" />
            <TrustBand tier="verified" size="sm" />
            <TrustBand tier="trusted" size="sm" />
          </div>
        </div>
        <ButtonLink href="/partner/onboarding" variant="secondary" size="lg">
          List your business
        </ButtonLink>
      </section>
    </div>
  );
}
