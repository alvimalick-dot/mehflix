import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/ui";
import { LoadError } from "@/components/partner/load-error";
import { getVendorNotifications, loadOrError } from "@/lib/api/vendor-portal";

export const metadata = { title: "Notifications · Partner workspace · MEHFLIX" };

export default async function NotificationsPage() {
  const result = await loadOrError(getVendorNotifications);
  if (!result.ok) {
    return (
      <>
        <PageHeader crumbs={[{ label: "Notifications" }, { label: "Partner" }]} title="Notifications" />
        <LoadError message={result.error} />
      </>
    );
  }
  const unread = result.data.filter((notification) => notification.unread).length;
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Notifications" }, { label: "Partner" }]}
        title="Notifications"
        subtitle={`${unread} unread · Updates from the Mehflix team`}
      />
      {result.data.length === 0 ? (
        <EmptyState title="No notifications yet" body="Updates about your Mehflix requests, bookings and verification will appear here." />
      ) : (
        <ul className="flex max-w-3xl flex-col gap-3">
          {result.data.map((notification) => (
            <li key={notification.id}>
              <Link
                href={notification.href}
                className={`flex min-h-16 gap-4 border bg-white px-4 py-3 hover:border-ink ${notification.unread ? "border-[1.5px] border-ink" : "border-line"}`}
              >
                <time dateTime={notification.createdAt} className="w-28 shrink-0 text-sm text-muted">
                  {new Date(notification.createdAt).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" })}
                </time>
                <span className="font-bold">{notification.title}{notification.unread && <span className="sr-only"> (unread)</span>}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
