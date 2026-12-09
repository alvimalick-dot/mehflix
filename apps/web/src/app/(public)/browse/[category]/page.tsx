import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ButtonLink, Display, EmptyState, PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { VendorCard } from "@/components/public/vendor-card";
import { loadOrError } from "@/lib/api/load";
import { getCategories, searchVendors } from "@/lib/api/marketplace";
import { categoryCopy } from "@/lib/content/categories";

/** Category (from the API) + its first vendors. `null` data → the category doesn't exist. */
function loadCategory(slug: string) {
  return loadOrError(async () => {
    const [cats, vendors] = await Promise.all([getCategories(), searchVendors({ category: slug, page: 1, pageSize: 3 })]);
    const c = cats.find((x) => x.uiSlug === slug);
    if (!c) return null;
    const copy = categoryCopy(slug, c.name);
    return {
      category: { slug, name: copy.name, intro: c.description ?? copy.intro, hero: copy.hero, featuredHeading: copy.featuredHeading },
      featured: vendors.items,
      total: vendors.total,
    };
  });
}

export async function generateMetadata({ params }: { params: Promise<{ category: string }> }): Promise<Metadata> {
  const { category } = await params;
  const loaded = await loadCategory(category);
  if (!loaded.ok) return { title: `${categoryCopy(category).name} · MEHFLIX` };
  return { title: loaded.data ? `${loaded.data.category.name} · MEHFLIX` : "Category not found · MEHFLIX" };
}

export default async function CategoryPage({ params }: { params: Promise<{ category: string }> }) {
  const { category: slug } = await params;
  const loaded = await loadCategory(slug);
  if (!loaded.ok) {
    return (
      <div>
        <PageHeader crumbs={[{ label: "Browse", href: "/marketplace" }, { label: categoryCopy(slug).name }]} title={categoryCopy(slug).name} className="mb-6" />
        <LoadError message={loaded.message} retryHref={`/browse/${slug}`} />
      </div>
    );
  }
  if (!loaded.data) notFound();
  const { category, featured, total } = loaded.data;
  const searchHref = `/search?category=${category.slug}`;

  return (
    <div>
      <PageHeader
        crumbs={[{ label: "Browse", href: "/marketplace" }, { label: category.name }]}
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
            <span id="featured">{category.featuredHeading}</span>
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
            action={<ButtonLink href="/marketplace">Browse all categories</ButtonLink>}
          />
        )}
      </section>
    </div>
  );
}
