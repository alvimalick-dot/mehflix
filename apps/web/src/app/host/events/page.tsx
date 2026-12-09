import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink, EmptyState, PageHeader, Tabs } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { getEventTabs } from "@/lib/api/host";
import { loadOrError } from "@/lib/api/load";
import type { EventSummary } from "@/lib/types/host";

export const metadata: Metadata = { title: "My events" };

const TAB_KEYS = [
  { key: "upcoming", label: "Upcoming" },
  { key: "drafts", label: "Drafts" },
  { key: "past", label: "Past" },
] as const;

const pad = (n: number) => String(n).padStart(2, "0");

export default async function MyEventsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const loaded = await loadOrError(getEventTabs, { signInNext: "/host/events" });
  if (!loaded.ok) {
    return (
      <div>
        <PageHeader crumbs={[{ label: "My events" }]} title="My events" />
        <LoadError message={loaded.message} retryHref="/host/events" />
      </div>
    );
  }
  const TABS = TAB_KEYS.map((t) => ({ ...t, items: loaded.data[t.key] }));
  const active = Math.max(
    0,
    TABS.findIndex((t) => t.key === tab),
  );
  const list: readonly EventSummary[] = TABS[active]!.items;

  return (
    <div>
      <PageHeader
        crumbs={[{ label: "Overview", href: "/host" }, { label: "My events" }]}
        title="My events"
        subtitle="Plan and track your upcoming gatherings."
        actions={
          <ButtonLink href="/host/events/new" className="w-full sm:w-52">
            <span aria-hidden>+</span> Create event
          </ButtonLink>
        }
        className="mb-7"
      />

      <Tabs
        items={TABS.map((t) => ({ label: `${t.label} · ${pad(t.items.length)}`, href: `/host/events?tab=${t.key}` }))}
        active={active}
        className="flex-nowrap [&>a]:min-w-0 [&>a]:flex-1 [&>a]:whitespace-nowrap [&>a]:px-2 sm:[&>a]:min-w-40 sm:[&>a]:flex-none sm:[&>a]:px-5"
      />

      {list.length > 0 ? (
        <ul className="mt-6 flex flex-col gap-4" aria-label={`${TABS[active]!.label} events`}>
          {list.map((e) => (
            <li key={e.id}>
              <Link
                href={e.href}
                className="group flex min-h-23 flex-col justify-center border border-line bg-white px-4 py-4 hover:border-ink"
              >
                <span className="text-lg font-bold group-hover:underline">{e.name}</span>
                <span className="mt-2 text-muted tnum">{e.meta}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          className="mt-6"
          title="No events yet"
          body="Create an event to start your run sheet."
          action={<ButtonLink href="/host/events/new">Create event</ButtonLink>}
        />
      )}
    </div>
  );
}
