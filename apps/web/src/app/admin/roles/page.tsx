import { ButtonLink, EmptyState, PageHeader } from "@/components/ui";

export const metadata = { title: "Admin roles and access · MEHFLIX admin" };

export default function AdminRolesPage() {
  return (
    <div>
      {/* The API has no endpoint for listing admin roles or assigning them yet. */}
      <PageHeader
        crumbs={[{ label: "Admin roles", href: "/admin/roles" }, { label: "Operations" }]}
        title="Admin roles and access"
        subtitle="Reviewers handle verification and review moderation. Super admins also manage the catalog."
      />
      <EmptyState
        title="Role management isn’t available yet"
        body="Admin roles can’t be viewed or changed from here yet."
        action={
          <ButtonLink href="/admin/people" variant="secondary">
            Go to people and companies
          </ButtonLink>
        }
      />
    </div>
  );
}
