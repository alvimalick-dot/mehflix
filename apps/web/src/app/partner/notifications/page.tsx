import Link from "next/link";
import { Button, PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { markAllNotificationsRead, openNotification } from "@/app/actions/partner";
import { loadOrError } from "@/lib/api/load";
import { getNotifications, type PartnerNotification } from "@/lib/api/partner";
import { cn } from "@/lib/cn";

export const metadata = { title: "Notifications · Partner workspace · MEHFLIX" };

function Body({ n }: { n: PartnerNotification }) {
  return (
    <>
      <span className="w-20 shrink-0 text-sm font-bold text-muted tnum">{n.time}</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 font-bold">
          {n.unread && <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full bg-ink" />}
          {n.title}
          {n.unread && <span className="sr-only">(unread)</span>}
        </span>
        {n.body && <span className="mt-0.5 block text-sm text-muted tnum">{n.body}</span>}
      </span>
    </>
  );
}

export default async function NotificationsPage() {
  const loaded = await loadOrError(getNotifications, { signInNext: "/partner/notifications" });
  if (!loaded.ok) {
    return (
      <>
        <PageHeader crumbs={[{ label: "Notifications" }, { label: "Partner" }]} title="Notifications" />
        <LoadError message={loaded.message} retryHref="/partner/notifications" />
      </>
    );
  }
  const items = loaded.data;
  const unread = items.filter((n) => n.unread).length;
  const row = (n: PartnerNotification) =>
    cn("flex w-full gap-4 bg-white px-4 py-3 text-left hover:border-ink", n.unread ? "border-[1.5px] border-ink" : "border border-line");

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Notifications" }, { label: "Partner" }]}
        title="Notifications"
        subtitle={`${unread} unread · Requests, payments and verification`}
        actions={
          unread > 0 ? (
            <form action={markAllNotificationsRead}>
              <Button type="submit" variant="secondary" className="w-full sm:w-52">
                Mark all as read
              </Button>
            </form>
          ) : undefined
        }
      />
      {items.length === 0 ? (
        <p className="max-w-3xl border border-line bg-white p-4 text-muted">No notifications yet.</p>
      ) : (
        <ul className="flex max-w-3xl flex-col gap-3">
          {items.map((n) => (
            <li key={n.id}>
              {n.unread ? (
                // Opening an unread notification marks it read, then follows its link.
                <form action={openNotification}>
                  <input type="hidden" name="id" value={n.id} />
                  <input type="hidden" name="href" value={n.href} />
                  <button type="submit" className={row(n)}>
                    <Body n={n} />
                  </button>
                </form>
              ) : (
                <Link href={n.href} className={row(n)}>
                  <Body n={n} />
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
