import { WorkspaceShell } from "@/components/shell/workspace";
import { requireVerifiedSessionUser } from "@/lib/api/session";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await requireVerifiedSessionUser(["customer", "super_admin"]);
  return (
    <WorkspaceShell role="host" user={user}>
      {children}
    </WorkspaceShell>
  );
}
