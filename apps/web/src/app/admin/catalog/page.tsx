import { PageHeader, StateStrip } from "@/components/ui";
import { CatalogList, CustomFieldForm } from "@/components/admin/catalog-manager";
import { catalogItems, fieldTypes } from "@/lib/mock-admin";

export const metadata = { title: "Marketplace catalog · MEHFLIX admin" };

export default function CatalogPage() {
  return (
    <div>
      <PageHeader
        crumbs={[{ label: "Catalog", href: "/admin/catalog" }, { label: "Operations" }]}
        title="Marketplace catalog"
        subtitle="Manage categories, enabled cities and event types."
      />
      <div className="grid items-start gap-5 lg:grid-cols-[1.08fr_1fr]">
        <CatalogList initial={catalogItems} cities={["Islamabad", "Lahore", "Karachi", "Faisalabad"]} />
        <CustomFieldForm types={fieldTypes} />
      </div>
      <StateStrip empty="No records to display" error="Couldn't load catalog" emptyAction="Clear filters" />
    </div>
  );
}
