import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { MoneySettingsForms } from "@/components/admin/money-settings-form";
import { getMoneySettings } from "@/lib/api/admin";
import { loadOrError } from "@/lib/api/load";
import { getVerifiedSessionUser } from "@/lib/api/session";

export const metadata = { title: "Fees & advance · MEHFLIX admin" };

export default async function MoneySettingsPage() {
  const crumbs = [{ label: "Fees & advance", href: "/admin/settings" }, { label: "Operations" }];
  const user = await getVerifiedSessionUser();
  if (!user?.roles.includes("super_admin")) {
    return (
      <div>
        <PageHeader crumbs={crumbs} title="Fees & advance" />
        <p className="max-w-xl text-sm">Only super admins can change Mehflix's fees and the booking amount.</p>
      </div>
    );
  }
  const loaded = await loadOrError(getMoneySettings, { signInNext: "/admin/settings" });
  if (!loaded.ok) {
    return (
      <div>
        <PageHeader crumbs={crumbs} title="Fees & advance" />
        <LoadError message={loaded.message} retryHref="/admin/settings" />
      </div>
    );
  }
  return (
    <div>
      <PageHeader crumbs={crumbs} title="Fees & advance" subtitle="Vendor commissions are set per vendor under Vendors & commission." />
      <MoneySettingsForms advancePercent={loaded.data.advancePercent} managementFeeMinor={loaded.data.managementFeeMinor} />
    </div>
  );
}
