import { ButtonLink, Display, PageHeader, StateStrip } from "@/components/ui";
import { DataSourceBadge } from "@/components/ui/data-source";
import { BoxStatic } from "@/components/admin/fields";
import { adminRoles } from "@/lib/mock-admin";

export const metadata = { title: "Admin roles and access · MEHFLIX admin" };

export default function AdminRolesPage() {
  return (
    <div>
      {/* The API has no endpoint for admin roles or role assignment yet. */}
      <DataSourceBadge loaded={{ source: "demo", reason: "No admin roles endpoint in the API yet" }} />
      <PageHeader
        crumbs={[{ label: "Admin roles", href: "/admin/roles" }, { label: "Operations" }]}
        title="Admin roles and access"
        subtitle="Assign the minimum permissions needed for each role."
      />
      <div className="grid items-stretch gap-5 lg:grid-cols-[1.1fr_1fr]">
        {adminRoles.map((r, i) => (
          <section key={r.role} aria-labelledby={`role-${i}`} className="flex flex-col border border-line bg-white p-4 lg:min-h-114">
            <Display as="h2" className="text-xl md:text-[1.6rem]">
              <span id={`role-${i}`}>{r.role}</span>
            </Display>
            <div className="mt-5 flex flex-col gap-3">
              <BoxStatic label={r.member}>{r.role}</BoxStatic>
              {r.items.map(([k, v]) => (
                <BoxStatic key={k} label={k}>
                  {v}
                </BoxStatic>
              ))}
            </div>
            {r.role === "Super-admin" && (
              <div className="mt-16 lg:mt-20">
                <ButtonLink href="/admin/people" className="min-w-50">
                  Manage access
                </ButtonLink>
                <p className="mt-3 text-sm text-muted">Role changes are recorded in the audit log.</p>
              </div>
            )}
          </section>
        ))}
      </div>
      <StateStrip empty="No records to display" error="Couldn't load admin roles" emptyAction="Clear filters" />
    </div>
  );
}
