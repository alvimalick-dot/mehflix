"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { signOut } from "@/app/actions/auth";
import type { SessionUser } from "@/lib/api/session-constants";
import { cn } from "@/lib/cn";
import { Logo } from "./public";

export type WorkspaceRole = "host" | "partner" | "admin";

type NavItem = { label: string; href: string; icon: string };

const NAV: Record<WorkspaceRole, { title: string; footer: string; user: string; items: NavItem[] }> = {
  host: {
    title: "Host workspace",
    footer: "Brand Futures Studio",
    user: "Hira Ahmed",
    items: [
      { label: "Overview", href: "/host", icon: "⌂" },
      { label: "My events", href: "/host/events", icon: "▤" },
      { label: "Quotes", href: "/host/quotes", icon: "▧" },
      { label: "Bookings", href: "/host/bookings", icon: "▣" },
      { label: "Inbox", href: "/host/inbox", icon: "▭" },
      { label: "Company settings", href: "/host/company", icon: "◎" },
    ],
  },
  partner: {
    title: "Partner workspace",
    footer: "Sonic Craft PK",
    user: "Ali Raza",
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
  admin: {
    title: "Marketplace admin",
    footer: "Marketplace operations",
    user: "Sana Noor",
    items: [
      { label: "Dashboard", href: "/admin", icon: "⌂" },
      { label: "Verification", href: "/admin/verification", icon: "▧" },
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
  /** Signed-in user; null shows demo mode (MEHFLIX_AUTH_MODE=optional). */
  user?: SessionUser | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const cfg = NAV[role];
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
              placeholder={role === "host" ? "Find an event or booking" : "Search workspace"}
              className="min-h-11 w-full bg-transparent text-sm outline-none placeholder:text-muted"
            />
          </label>
          <div className="ms-auto flex items-center gap-6 text-sm font-bold">
            <Link href={`${root}/notifications`} className="flex items-center gap-2">
              Notifications <span aria-hidden className="size-2.5 rounded-full bg-ink" />
              <span className="sr-only">(unread)</span>
            </Link>
            <details className="relative">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 [&::-webkit-details-marker]:hidden">
                <span className="hidden sm:inline">{user?.displayName ?? cfg.user}</span>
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
                    <p className="font-bold">Demo mode</p>
                    <p className="text-muted">You’re viewing sample data. Sign in to see your own.</p>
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
