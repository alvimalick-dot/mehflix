import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { getSessionUser } from "@/lib/api/session";

export const metadata: Metadata = { title: "Your account · MEHFLIX" };

export default async function AccountPage() {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in?next=%2Fhost%2Faccount");
  const contact = [user.email, user.phone].filter(Boolean).join(" · ");
  const rows: { title: string; body: React.ReactNode; href: string }[] = [
    { title: "My events", body: "Plans, run sheets and bookings", href: "/host/events" },
    { title: "Notifications", body: "Updates on your events and bookings", href: "/host/notifications" },
    { title: "Help and support", body: "Message the Mehflix team", href: "/host/inbox" },
  ];
  return (
    <>
      <PageHeader crumbs={[{ label: "Overview", href: "/host" }, { label: "Your account" }]} title="Your account" subtitle={user.displayName} />
      {contact && <p className="mb-6 text-muted">{contact}</p>}
      <ul className="flex max-w-xl flex-col gap-1.5">
        {rows.map((r) => (
          <li key={r.title}>
            <Link href={r.href} className="group flex min-h-14 items-center gap-3 border border-line bg-white px-3.5 py-2.5 hover:border-ink">
              <span className="flex-1">
                <span className="block font-bold group-hover:underline">{r.title}</span>
                <span className="block text-sm text-muted">{r.body}</span>
              </span>
              <span aria-hidden>›</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
