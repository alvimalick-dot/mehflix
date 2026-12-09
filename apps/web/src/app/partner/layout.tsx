import { WorkspaceShell } from "@/components/shell/workspace";
import { getSessionUser } from "@/lib/api/session";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  return (
    <WorkspaceShell role="partner" user={user}>
      {children}
    </WorkspaceShell>
  );
}
