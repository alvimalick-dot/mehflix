import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { DataTable, type TableRow } from "@/components/admin/data-table";
import { formatCommission } from "@/components/admin/commission-form";
import { getVendorCommissions } from "@/lib/api/admin";
import { loadOrError } from "@/lib/api/load";

export const metadata = { title: "Vendors & commission · MEHFLIX admin" };

export default async function VendorCommissionsPage() {
  const loaded = await loadOrError(getVendorCommissions, { signInNext: "/admin/vendors" });
  const crumbs = [{ label: "Vendors", href: "/admin/vendors" }, { label: "Operations" }];
  if (!loaded.ok) {
    return (
      <div>
        <PageHeader crumbs={crumbs} title="Vendors & commission" />
        <LoadError message={loaded.message} retryHref="/admin/vendors" />
      </div>
    );
  }
  const vendors = loaded.data;
  const missing = vendors.filter((v) => v.commissionBps === null).length;

  const rows: TableRow[] = vendors.map((v) => ({
    id: v.vendorId,
    label: v.vendor,
    filter: v.commissionBps === null ? "Commission missing" : v.suspended ? "Suspended" : "Live",
    sort: v.commissionBps ?? -1,
    cells: [
      <Link key="v" href={`/admin/verification/${v.vendorId}`} className="hover:underline">
        {v.vendor}
      </Link>,
      v.city,
      v.category,
      <span key="c" className={v.commissionBps === null ? "font-bold text-error" : undefined}>
        {formatCommission(v.commissionBps)}
      </span>,
      v.commissionBps === null ? "Hidden: no commission" : v.suspended ? "Suspended" : "Live",
    ],
  }));

  return (
    <div>
      <PageHeader
        crumbs={crumbs}
        title="Vendors & commission"
        subtitle={`${vendors.length} approved vendor${vendors.length === 1 ? "" : "s"} · ${missing} without a commission (hidden from customers)`}
      />
      <DataTable
        title="Approved vendors"
        columns={["Vendor", "City", "Category", "Commission", "Status"]}
        rows={rows}
        total={vendors.length}
        noun="vendors"
      />
    </div>
  );
}
