import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader, Tabs, buttonClass } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { markAllNotificationsRead, markNotificationRead } from "@/app/actions/host";
import { ActionButton } from "@/components/host-quotes/action-button";
import { getNotifications } from "@/lib/api/host";
import { loadOrError } from "@/lib/api/load";
import { cn } from "@/lib/cn";
import type { Notice } from "@/lib/types/host";

export const metadata: Metadata = { title: "Notifications · MEHFLIX" };

const kind: Record<Notice["kind"], { label: string; cls: string }> = {
  quote: { label: "Quote", cls: "bg-rev-blue" },
  booking: { label: "Booking", cls: "bg-paper" },
  payment: { label: "Payment", cls: "bg-ink text-white" },
  team: { label: "Team", cls: "bg-rev-yellow" },
  message: { label: "Message", cls: "border border-ink bg-white" },
  event: { label: "Event", cls: "bg-rev-pink" },
};

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const { filter } = await searchParams;
  const loaded = await loadOrError(getNotifications, { signInNext: "/host/notifications" });
  if (!loaded.ok) {
    return (
      <>
        <PageHeader crumbs={[{ label: "Overview", href: "/host" }, { label: "Notifications" }]} title="Notifications" />
        <LoadError message={loaded.message} retryHref="/host/notifications" />
      </>
    );
  }
  const notices = loaded.data;
  const live = true;
  const filters = [
    { key: "all", label: "All" },
    { key: "unread", label: "Unread" },
    { key: "quote", label: "Quotes" },
    { key: "booking", label: "Bookings and payments" },
  ];
  const activeIdx = Math.max(0, filters.findIndex((f) => f.key === filter));
  const shown = notices.filter((n) => {
    if (filter === "unread") return n.unread;
    if (filter === "quote") return n.kind === "quote";
    if (filter === "booking") return n.kind === "booking" || n.kind === "payment";
    return true;
  });
  const unread = notices.filter((n) => n.unread).length;

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Overview", href: "/host" }, { label: "Notifications" }]}
        title="Notifications"
        subtitle={`${unread} unread · quote and booking updates`}
        actions={
          live && unread > 0 ? (
            <ActionButton action={markAllNotificationsRead} className={buttonClass("secondary")} pendingLabel="Marking…">
              Mark all read
            </ActionButton>
          ) : undefined
        }
      />
      <Tabs
        className="mb-6"
        active={activeIdx}
        items={filters.map((f) => ({ label: f.label, href: f.key === "all" ? "/host/notifications" : `/host/notifications?filter=${f.key}` }))}
      />
      {shown.length === 0 ? (
        <EmptyState title="Nothing here" body="You’re up to date." />
      ) : (
        <ul className="flex flex-col gap-3">
          {shown.map((n) => (
            <li key={n.id} className={cn(live && n.unread && "flex flex-wrap items-stretch gap-2")}>
              <Link
                href={n.href}
                className={cn(
                  "group flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2 border bg-white px-4 py-3",
                  n.unread ? "border-[1.5px] border-ink" : "border-line hover:border-ink",
                )}
              >
                <span className={cn("inline-flex min-h-7 w-24 items-center justify-center text-xs font-bold", kind[n.kind].cls)}>
                  {kind[n.kind].label}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold group-hover:underline">{n.title}</span>
                  <span className="block text-sm text-muted tnum">{n.body}</span>
                </span>
                <span className="text-sm text-muted tnum">{n.when}</span>
                {n.unread && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold">
                    <span aria-hidden className="h-2 w-2 rounded-full bg-gel" /> Unread
                  </span>
                )}
              </Link>
              {live && n.unread && (
                <ActionButton
                  action={markNotificationRead.bind(null, n.id)}
                  className={buttonClass("secondary", "sm", "self-stretch")}
                  pendingLabel="…"
                  aria-label={`Mark “${n.title}” as read`}
                >
                  Mark read
                </ActionButton>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
