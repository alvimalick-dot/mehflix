"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { signOut } from "@/app/actions/auth";
import type { SessionUser } from "@/lib/api/session-constants";
import { cn } from "@/lib/cn";
import { Logo } from "./logo";

export type WorkspaceRole = "host" | "partner" | "admin" | "team";

type NavItem = { label: string; href: string; icon: string };

const NAV: Record<WorkspaceRole, { title: string; footer: string; items: NavItem[] }> = {
  host: {
    title: "Host workspace",
    footer: "Plan your event. We handle the rest.",
    items: [
      { label: "My plans", href: "/host/plans", icon: "⌂" },
      { label: "Plan a new event", href: "/plan", icon: "✧" },
      { label: "Notifications", href: "/host/notifications", icon: "▭" },
      { label: "Account", href: "/host/account", icon: "◎" },
    ],
  },
  partner: {
    title: "Partner workspace",
    footer: "Mehflix partners",
    items: [
      { label: "Dashboard", href: "/partner", icon: "⌂" },
      { label: "Listing & packages", href: "/partner/listing", icon: "▤" },
      { label: "Requests", href: "/partner/requests", icon: "▧" },
      { label: "Calendar", href: "/partner/calendar", icon: "▦" },
      { label: "Bookings", href: "/partner/bookings", icon: "▣" },
      { label: "Subscription", href: "/partner/subscription", icon: "✧" },
      { label: "Earnings", href: "/partner/earnings", icon: "◫" },
      { label: "Verification", href: "/partner/verification", icon: "◎" },
    ],
  },
  team: {
    title: "Mehflix team",
    footer: "Every plan, one team.",
    items: [
      { label: "All plans", href: "/team/plans", icon: "⌂" },
      { label: "Team members", href: "/team/members", icon: "◎" },
    ],
  },
  admin: {
    title: "Marketplace admin",
    footer: "Marketplace operations",
    items: [
      { label: "Dashboard", href: "/admin", icon: "⌂" },
      { label: "Verification", href: "/admin/verification", icon: "▧" },
      { label: "Vendors & commission", href: "/admin/vendors", icon: "%" },
      { label: "Fees & advance", href: "/admin/settings", icon: "₨" },
      { label: "People & companies", href: "/admin/people", icon: "▤" },
      { label: "Bookings & disputes", href: "/admin/bookings", icon: "▦" },
      { label: "Reviews", href: "/admin/reviews", icon: "▣" },
      { label: "Catalog", href: "/admin/catalog", icon: "✧" },
      { label: "Audit log", href: "/admin/audit", icon: "◫" },
      { label: "Admin roles", href: "/admin/roles", icon: "◎" },
    ],
  },
};

function isActive(pathname: string, href: string, root: string) {
  if (href === root) return pathname === root;
  return pathname === href || pathname.startsWith(href + "/");
}

export function WorkspaceShell({
  role,
  user,
  children,
}: {
  role: WorkspaceRole;
  /** Canonical user loaded from the API in the server-side workspace layout. */
  user?: SessionUser | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const base = NAV[role];
  // Super admins also run the Mehflix team desk; give them a way in from the admin area.
  const cfg =
    role === "admin" && user?.roles.includes("super_admin")
      ? { ...base, items: [...base.items, { label: "Team desk", href: "/team/plans", icon: "✦" }] }
      : base;
  const root = `/${role}`;

  const nav = (
    <nav aria-label={cfg.title} className="flex flex-1 flex-col">
      <p className="px-6 pb-4 text-xs font-bold text-white/80">{cfg.title}</p>
      <ul className="flex flex-col gap-1.5 px-3">
        {cfg.items.map((it) => {
          const active = isActive(pathname, it.href, root);
          return (
            <li key={it.href}>
              <Link
                href={it.href}
                onClick={() => setOpen(false)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 px-3 text-sm font-bold",
                  active ? "bg-gel text-white" : "text-white hover:bg-white/10",
                )}
              >
                <span aria-hidden className="w-4 text-center text-xs opacity-90">
                  {it.icon}
                </span>
                {it.label}
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="mt-auto px-6 pb-8 pt-10 text-sm font-bold text-white">{cfg.footer}</p>
    </nav>
  );

  return (
    <div className="flex min-h-dvh">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:inset-s-4 focus:top-4 focus:z-50 focus:bg-white focus:p-3">
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="no-print sticky top-0 hidden h-dvh w-58 shrink-0 flex-col bg-ink lg:flex">
        <div className="px-6 pb-10 pt-9">
          <Logo inverted />
        </div>
        {nav}
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button aria-label="Close menu" className="absolute inset-0 bg-ink/50" onClick={() => setOpen(false)} />
          <aside className="relative flex h-full w-72 flex-col bg-ink">
            <div className="flex items-center justify-between px-6 pb-8 pt-6">
              <Logo inverted />
              <button onClick={() => setOpen(false)} className="min-h-11 min-w-11 text-2xl text-white" aria-label="Close menu">
                ×
              </button>
            </div>
            {nav}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-18 items-center gap-4 border-b border-line bg-white px-4 md:px-10">
          <button
            className="flex min-h-11 min-w-11 items-center justify-center border-[1.5px] border-ink lg:hidden"
            aria-label="Open menu"
            onClick={() => setOpen(true)}
          >
            <span aria-hidden>☰</span>
          </button>
          <label className="hidden w-full max-w-md items-center gap-2 border border-line bg-paper/60 px-3 sm:flex">
            <span aria-hidden className="text-muted">
              ⌕
            </span>
            <span className="sr-only">Search workspace</span>
            <input
              type="search"
              placeholder={role === "host" ? "Find a plan" : "Search workspace"}
              className="min-h-11 w-full bg-transparent text-sm outline-none placeholder:text-muted"
            />
          </label>
          <div className="ms-auto flex items-center gap-6 text-sm font-bold">
            {role !== "team" && (
              <Link href={`${root}/notifications`} className="flex items-center gap-2">
                Notifications
              </Link>
            )}
            <details className="relative">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 [&::-webkit-details-marker]:hidden">
                <span className="hidden sm:inline">{user?.displayName ?? "Account"}</span>
                <span className="sm:hidden">Account</span>
                <span aria-hidden className="text-xs">⌄</span>
              </summary>
              <div className="absolute inset-e-0 top-12 z-40 w-64 border-[1.5px] border-ink bg-white p-4 text-sm font-normal shadow-[4px_4px_0_var(--color-ink)]">
                {user ? (
                  <>
                    <p className="font-bold">{user.displayName}</p>
                    <p className="break-all text-muted">{user.email}</p>
                    <form action={signOut} className="mt-3">
                      <button type="submit" className="min-h-11 w-full border-[1.5px] border-ink font-bold hover:bg-paper">
                        Sign out
                      </button>
                    </form>
                  </>
                ) : (
                  <>
                    <p className="font-bold">Not signed in</p>
                    <p className="text-muted">Sign in to see your workspace.</p>
                    <Link
                      href={`/sign-in?next=${encodeURIComponent(pathname)}`}
                      className="mt-3 flex min-h-11 items-center justify-center bg-marquee font-bold text-on-marquee"
                    >
                      Sign in
                    </Link>
                  </>
                )}
              </div>
            </details>
          </div>
        </header>
        <main id="main" className="w-full max-w-300 flex-1 px-4 py-8 md:px-10 md:py-10">
          {children}
        </main>
      </div>
    </div>
  );
}
