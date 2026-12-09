import Link from "next/link";
import { Display, PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { getNotifications } from "@/lib/api/admin";
import { loadOrError } from "@/lib/api/load";
import { cn } from "@/lib/cn";

export const metadata = { title: "Notifications · MEHFLIX admin" };

export default async function AdminNotificationsPage() {
  const loaded = await loadOrError(getNotifications, { signInNext: "/admin/notifications" });
  if (!loaded.ok) {
    return (
      <div>
        <PageHeader crumbs={[{ label: "Notifications", href: "/admin/notifications" }, { label: "Operations" }]} title="Notifications" />
        <LoadError message={loaded.message} retryHref="/admin/notifications" />
      </div>
    );
  }
  const items = loaded.data.items;
  const unread = items.filter((n) => n.unread).length;

  return (
    <div>
      <PageHeader
        crumbs={[{ label: "Notifications", href: "/admin/notifications" }, { label: "Operations" }]}
        title="Notifications"
        subtitle={`${unread} unread · SLA breaches, disputes and flags`}
      />
      <section aria-labelledby="notif" className="border border-line bg-white p-4">
        <Display as="h2" className="text-xl md:text-[1.6rem]">
          <span id="notif">Latest</span>
        </Display>
        {items.length === 0 ? (
          <p className="mt-4 text-sm text-muted">No notifications yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {items.map((n) => (
              <li key={n.id}>
                <Link href={n.href} className={cn("flex min-h-16 items-start gap-4 px-2 py-3.5 hover:bg-paper", n.unread && "bg-paper/60")}>
                  <span
                    aria-hidden
                    className={cn("mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full", n.unread ? "bg-ink" : "border border-line")}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">{n.title}</span>
                    <span className="block text-sm text-muted tnum">{n.body}</span>
                  </span>
                  <span className="shrink-0 text-right text-sm tnum">
                    <span className="block text-muted">{n.time}</span>
                    {n.unread && <span className="block text-xs font-bold">Unread</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
