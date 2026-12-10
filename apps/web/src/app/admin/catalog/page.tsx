import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { CatalogList, CustomFieldForm, liveFieldTypes } from "@/components/admin/catalog-manager";
import { getCatalog, type Catalog } from "@/lib/api/admin";
import { loadOrError } from "@/lib/api/load";
import { getVerifiedSessionUser } from "@/lib/api/session";

export const metadata = { title: "Marketplace catalog · MEHFLIX admin" };

const state = (launched: boolean) => (launched ? "Enabled" : "Not launched");

function toItems(c: Catalog) {
  return [
    ...c.categories.map((x) => ({ kind: "Category", value: `${x.name} · ${state(x.launched)}` })),
    ...c.cities.map((x) => ({ kind: "City", value: `${x.name}${x.region ? `, ${x.region}` : ""} · ${state(x.launched)}` })),
    ...c.eventTypes.map((x) => ({ kind: "Event type", value: `${x.name} · ${state(x.launched)}` })),
  ];
}

export default async function CatalogPage() {
  const [loaded, user] = await Promise.all([
    loadOrError(getCatalog, { signInNext: "/admin/catalog" }),
    getVerifiedSessionUser(),
  ]);
  if (!loaded.ok) {
    return (
      <div>
        <PageHeader crumbs={[{ label: "Catalog", href: "/admin/catalog" }, { label: "Operations" }]} title="Marketplace catalog" />
        <LoadError message={loaded.message} retryHref="/admin/catalog" />
      </div>
    );
  }
  const catalog = loaded.data;
  // Catalog writes are super_admin only; reviewers see the catalog with a clear note instead of the controls.
  const canEdit = !!user?.roles.includes("super_admin");

  return (
    <div>
      <PageHeader
        crumbs={[{ label: "Catalog", href: "/admin/catalog" }, { label: "Operations" }]}
        title="Marketplace catalog"
        subtitle="Manage categories, enabled cities and event types."
      />
      <div className="grid items-start gap-5 lg:grid-cols-[1.08fr_1fr]">
        <CatalogList
          initial={toItems(catalog)}
          live={{
            cities: catalog.cities
              .filter((c) => !c.launched)
              .map((c) => ({ value: `${c.slug}|${c.name}|${c.region ?? ""}`, label: c.name })),
          }}
          canEdit={canEdit}
        />
        <CustomFieldForm
          types={liveFieldTypes}
          live={{ categories: catalog.categories.map((c) => ({ id: c.id, name: c.name })) }}
          canEdit={canEdit}
        />
      </div>
    </div>
  );
}
