import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, StateStrip } from "@/components/ui";
import { company } from "@/lib/mock-host-bookings";

export const metadata: Metadata = { title: "Your account · MEHFLIX" };

export default function AccountPage() {
  const owner = company.team[0]!;
  const rows: { title: string; body: React.ReactNode; href: string }[] = [
    { title: "Company settings", body: company.name, href: "/host/company" },
    { title: "Team members", body: `${owner.name} · ${owner.role}`, href: "/host/company#team" },
    { title: "Invoice details", body: "NTN and billing address", href: "/host/company#invoice" },
    {
      title: "Language",
      body: (
        <>
          English /{" "}
          <span lang="ur" dir="rtl" className="font-urdu">
            اردو
          </span>
        </>
      ),
      href: "/ur",
    },
    { title: "Help and support", body: "Contact MEHFLIX", href: "/host/inbox?thread=mehflix" },
  ];
  return (
    <>
      <PageHeader crumbs={[{ label: "Overview", href: "/host" }, { label: "Your account" }]} title="Your account" subtitle={`${owner.name} · ${company.name}`} />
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
      <StateStrip empty="Nothing here yet" error="Couldn’t load your account" />
    </>
  );
}
