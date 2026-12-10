import { WorkspaceShell } from "@/components/shell/workspace";
import { requireVerifiedSessionUser } from "@/lib/api/session";

export default async function Layout({ children }: { children: React.ReactNode }) {
  // Onboarding is intentionally open to any authenticated account; the proxy
  // enforces vendor roles on every other partner route.
  const user = await requireVerifiedSessionUser();
  return (
    <WorkspaceShell role="partner" user={user}>
      {children}
    </WorkspaceShell>
  );
}
