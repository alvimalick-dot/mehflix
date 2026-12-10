import { WorkspaceShell } from "@/components/shell/workspace";
import { requireVerifiedSessionUser } from "@/lib/api/session";

export default async function TeamLayout({ children }: { children: React.ReactNode }) {
  const user = await requireVerifiedSessionUser(["coordinator", "super_admin"]);
  return (
    <WorkspaceShell role="team" user={user}>
      {children}
    </WorkspaceShell>
  );
}
