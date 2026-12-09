import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ButtonLink, Display, EmptyState, PageHeader, StateStrip } from "@/components/ui";
import { VendorCard } from "@/components/public/vendor-card";
import { DataSourceBadge } from "@/components/ui/data-source";
import { load } from "@/lib/api/load";
import { getCategories, searchVendors } from "@/lib/api/marketplace";
import { categories } from "@/lib/mock";
import { allVendors, featuredHeading, findCategory } from "@/lib/mock-public";

const GENERIC_HERO = "/images/concert-stage.jpg";

/** Category info + its first vendors: live from the API, demo data if the API is offline. */
async function loadCategory(slug: string) {
  return load(
    async () => {
      const [cats, vendors] = await Promise.all([getCategories(), searchVendors({ category: slug, page: 1, pageSize: 3 })]);
      const c = cats.find((x) => x.uiSlug === slug);
      if (!c) return null;
      const design = findCategory(slug); // hero photo and intro copy from the designs, when we have them
      return {
        category: {
          slug,
          name: c.name,
          intro: c.description ?? design?.intro ?? `Compare verified ${c.name.toLowerCase()} vendors and request quotes.`,
          hero: design?.hero ?? vendors.items[0]?.image ?? GENERIC_HERO,
        },
        featured: vendors.items,
        total: vendors.total,
      };
    },
    () => {
      const c = findCategory(slug);
      if (!c) return null;
      const inCategory = allVendors.filter((v) => v.categorySlug === c.slug);
      return { category: c, featured: inCategory.slice(0, 3), total: inCategory.length };
    },
  );
}

export async function generateMetadata({ params }: { params: Promise<{ category: string }> }): Promise<Metadata> {
  const { category } = await params;
  const { data } = await loadCategory(category);
  return { title: data ? `${data.category.name} · MEHFLIX` : "Category not found · MEHFLIX" };
}

export default async function CategoryPage({ params }: { params: Promise<{ category: string }> }) {
  const { category: slug } = await params;
  const loaded = await loadCategory(slug);
  if (!loaded.data) notFound();
  const { category, featured, total } = loaded.data;
  const heading = featuredHeading[category.slug] ?? "Featured vendors";
  const searchHref = `/search?category=${category.slug}`;

  return (
    <div>
      <DataSourceBadge loaded={loaded} />
      <PageHeader
        crumbs={[{ label: "Browse", href: "/" }, { label: category.name }]}
        title={category.name}
        subtitle={category.intro}
        className="mb-6"
      />

      <Image
        src={category.hero}
        alt=""
        width={1280}
        height={251}
        priority
        sizes="(min-width: 1280px) 1200px, 100vw"
        className="aspect-[16/9] w-full object-cover sm:aspect-[1280/251]"
      />

      <section aria-labelledby="featured" className="mt-10 md:mt-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <Display as="h2" className="text-[1.75rem]">
            <span id="featured">{heading}</span>
          </Display>
          {total > 0 && (
            <Link href={searchHref} className="inline-flex min-h-11 items-center gap-1.5 font-bold hover:underline">
              See all {total} in search <span aria-hidden>→</span>
            </Link>
          )}
        </div>
        {featured.length ? (
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((v) => (
              <li key={v.slug}>
                <VendorCard vendor={v} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            className="mt-4"
            title="No vendors in this category yet"
            body="New vendors are reviewed every week. Try another category for now."
            action={<ButtonLink href="/">Back to overview</ButtonLink>}
          />
        )}
      </section>

      <StateStrip empty="No vendors in this category yet" error="Couldn't load this category" />
    </div>
  );
}
