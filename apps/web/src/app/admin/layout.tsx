import { WorkspaceShell } from "@/components/shell/workspace";
import { requireVerifiedSessionUser } from "@/lib/api/session";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await requireVerifiedSessionUser(["reviewer", "super_admin"]);
  return (
    <WorkspaceShell role="admin" user={user}>
      {children}
    </WorkspaceShell>
  );
}
