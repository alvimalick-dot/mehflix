"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

const TABS = [
  { label: "Dashboard", href: "/partner", icon: "⌂" },
  { label: "Requests", href: "/partner/requests", icon: "▤" },
  { label: "Calendar", href: "/partner/calendar", icon: "▦" },
  { label: "Bookings", href: "/partner/bookings", icon: "▭" },
  { label: "Profile", href: "/partner/listing", icon: "◎" },
];

/** Bottom tab bar for the partner workspace on phones (≤640 px). */
export function PartnerTabBar() {
  const pathname = usePathname();
  return (
    <nav aria-label="Partner tabs" className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white sm:hidden">
      <ul className="grid grid-cols-5">
        {TABS.map((t) => {
          const active = t.href === "/partner" ? pathname === "/partner" : pathname.startsWith(t.href);
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className="flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-bold"
              >
                <span
                  aria-hidden
                  className={cn("flex h-7 w-11 items-center justify-center rounded-full", active ? "bg-rev-blue" : "text-muted")}
                >
                  {t.icon}
                </span>
                <span className={active ? "text-ink" : "text-muted"}>{t.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
