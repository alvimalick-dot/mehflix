import Link from "next/link";
import { PageHeader, StateStrip } from "@/components/ui";
import { cn } from "@/lib/cn";
import { partnerNotifications } from "@/lib/mock-partner";

export const metadata = { title: "Notifications · Partner workspace · MEHFLIX" };

export default function NotificationsPage() {
  const unread = partnerNotifications.filter((n) => n.unread).length;
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Notifications" }, { label: "Partner" }]}
        title="Notifications"
        subtitle={`${unread} unread · Requests, payments and verification`}
      />
      <ul className="flex max-w-3xl flex-col gap-3">
        {partnerNotifications.map((n) => (
          <li key={n.id}>
            <Link
              href={n.href}
              className={cn(
                "flex gap-4 bg-white px-4 py-3 hover:border-ink",
                n.unread ? "border-[1.5px] border-ink" : "border border-line",
              )}
            >
              <span className="w-20 shrink-0 text-sm font-bold text-muted tnum">{n.time}</span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 font-bold">
                  {n.unread && <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full bg-ink" />}
                  {n.title}
                  {n.unread && <span className="sr-only">(unread)</span>}
                </span>
                <span className="mt-0.5 block text-sm text-muted tnum">{n.body}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <StateStrip empty="No notifications yet" error="Couldn’t load notifications" />
    </>
  );
}
