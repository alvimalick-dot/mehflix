import { PageHeader, StateStrip } from "@/components/ui";
import { DataSourceBadge } from "@/components/ui/data-source";
import { CatalogList, CustomFieldForm, liveFieldTypes } from "@/components/admin/catalog-manager";
import { getCatalog, type Catalog } from "@/lib/api/admin";
import { load } from "@/lib/api/load";
import { getSessionUser } from "@/lib/api/session";
import { catalogItems, fieldTypes } from "@/lib/mock-admin";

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
    load<Catalog | null>(getCatalog, null, { needsAuth: true }),
    getSessionUser(),
  ]);
  const catalog = loaded.source === "api" ? loaded.data : null;
  // Catalog writes are super_admin only; reviewers see the catalog with a clear note instead of the controls.
  const canEdit = !catalog || !!user?.roles.includes("super_admin");

  return (
    <div>
      <DataSourceBadge loaded={loaded} />
      <PageHeader
        crumbs={[{ label: "Catalog", href: "/admin/catalog" }, { label: "Operations" }]}
        title="Marketplace catalog"
        subtitle="Manage categories, enabled cities and event types."
      />
      <div className="grid items-start gap-5 lg:grid-cols-[1.08fr_1fr]">
        {catalog ? (
          <>
            <CatalogList
              initial={toItems(catalog)}
              cities={[]}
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
          </>
        ) : (
          <>
            <CatalogList initial={catalogItems} cities={["Islamabad", "Lahore", "Karachi", "Faisalabad"]} />
            <CustomFieldForm types={fieldTypes} />
          </>
        )}
      </div>
      <StateStrip empty="No records to display" error="Couldn't load catalog" emptyAction="Clear filters" />
    </div>
  );
}
