import type { Metadata } from "next";
import { addTeamMember, removeTeamMember } from "@/app/actions/team";
import { ActionForm } from "@/components/plan/action-form";
import { Card, EmptyState, Field, Input, PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { loadOrError } from "@/lib/api/load";
import { getTeamMembers } from "@/lib/api/plans";
import { getVerifiedSessionUser } from "@/lib/api/session";

export const metadata: Metadata = { title: "Team members · Mehflix team" };

export default async function TeamMembersPage() {
  const [loaded, user] = await Promise.all([loadOrError(getTeamMembers, { signInNext: "/team/members" }), getVerifiedSessionUser()]);
  const isAdmin = Boolean(user?.roles.includes("super_admin"));

  return (
    <div>
      <PageHeader
        title="Team members"
        subtitle="Planners handle customer plans: they call vendors, send proposals and can be named event manager."
      />

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_380px]">
        {!loaded.ok ? (
          <LoadError message={loaded.message} retryHref="/team/members" />
        ) : loaded.data.length === 0 ? (
          <EmptyState title="No team members yet" body="Add a planner to start handling customer plans." />
        ) : (
          <div className="overflow-x-auto border border-line bg-white">
            <table className="w-full min-w-160 text-sm">
              <thead className="border-b-[1.5px] border-ink">
                <tr>
                  <th scope="col" className="px-3 py-3 text-start">Name</th>
                  <th scope="col" className="px-3 py-3 text-start">Contact</th>
                  <th scope="col" className="px-3 py-3 text-start">Role</th>
                  <th scope="col" className="px-3 py-3 text-end">Open plans</th>
                  {isAdmin && (
                    <th scope="col" className="px-3 py-3 text-end">
                      <span className="sr-only">Actions</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {loaded.data.map((m) => (
                  <tr key={m.id} className="border-b border-line last:border-0">
                    <td className="px-3 py-3 font-bold">
                      {m.name}
                      {m.id === user?.id && <span className="ms-2 text-xs font-normal text-muted">(you)</span>}
                    </td>
                    <td className="px-3 py-3">
                      <div className="break-all">{m.email}</div>
                      <div className={m.phone ? "" : "text-warning"}>{m.phone ?? "No phone: add one before naming them event manager"}</div>
                    </td>
                    <td className="px-3 py-3">{[m.isAdmin && "Admin", m.isPlanner && "Planner"].filter(Boolean).join(" · ")}</td>
                    <td className="px-3 py-3 text-end tnum">{m.openPlans}</td>
                    {isAdmin && (
                      <td className="px-3 py-3 text-end">
                        {m.isPlanner && (
                          <ActionForm action={removeTeamMember} hidden={{ userId: m.id }} submitLabel="Remove" variant="ghost" size="sm" className="justify-items-end" />
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {isAdmin ? (
          <Card title="Add a planner">
            <p className="mb-3 text-sm text-muted">
              They need a Mehflix account first: ask them to sign up at /sign-in with email. Then add that email here.
            </p>
            <ActionForm action={addTeamMember} submitLabel="Add to team" resetOnSuccess>
              <Field label="Their account email" htmlFor="member-email">
                <Input id="member-email" name="email" type="email" required autoComplete="off" />
              </Field>
            </ActionForm>
          </Card>
        ) : (
          <Card title="Adding people">
            <p className="text-sm text-muted">Only a Mehflix admin can add or remove team members.</p>
          </Card>
        )}
      </div>
    </div>
  );
}
