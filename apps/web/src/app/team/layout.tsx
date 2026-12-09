import { WorkspaceShell } from "@/components/shell/workspace";
import { getSessionUser } from "@/lib/api/session";

export default async function TeamLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  return (
    <WorkspaceShell role="team" user={user}>
      {children}
    </WorkspaceShell>
  );
}
