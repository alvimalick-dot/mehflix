import type { Metadata } from "next";
import Link from "next/link";
import { Display, PageHeader, StateStrip } from "@/components/ui";
import { BackLink } from "@/components/host-quotes/bits";
import { Composer } from "@/components/host-quotes/composer";
import { DataSourceBadge } from "@/components/ui/data-source";
import { sendMessage } from "@/app/actions/host";
import { getInbox, type Inbox } from "@/lib/api/host";
import { load } from "@/lib/api/load";
import { cn } from "@/lib/cn";
import { threads as demoThreads } from "@/lib/mock-host-bookings";

export const metadata: Metadata = { title: "Inbox · MEHFLIX" };

export default async function InboxPage({ searchParams }: { searchParams: Promise<{ thread?: string }> }) {
  const { thread: threadId } = await searchParams;
  const loaded = await load<Inbox>(
    () => getInbox(threadId),
    () => ({ threads: demoThreads, activeId: (demoThreads.find((t) => t.id === threadId) ?? demoThreads[0]!).id, live: false }),
    { needsAuth: true },
  );
  const { threads, live } = loaded.data;
  const selected = threadId ? threads.find((t) => t.id === loaded.data.activeId) : undefined;
  const active = threads.find((t) => t.id === loaded.data.activeId) ?? threads[0];

  if (!active) {
    return (
      <>
        <DataSourceBadge loaded={loaded} />
        <PageHeader crumbs={[{ label: "Overview", href: "/host" }, { label: "Inbox" }]} title="Inbox" subtitle="Messages and booking updates" />
        <p className="border-[1.5px] border-ink bg-white p-5">No messages yet. Conversations with vendors show up here.</p>
      </>
    );
  }

  return (
    <>
      <DataSourceBadge loaded={loaded} />
      <div className={cn(selected && "max-lg:hidden")}>
        <PageHeader crumbs={[{ label: "Overview", href: "/host" }, { label: "Inbox" }]} title="Inbox" subtitle="Messages and booking updates" />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        <nav aria-label="Conversations" className={cn(selected && "max-lg:hidden")}>
          <ul className="flex flex-col gap-3">
            {threads.map((t) => {
              const on = t.id === active.id;
              return (
                <li key={t.id}>
                  <Link
                    href={`/host/inbox?thread=${t.id}`}
                    aria-current={on ? "true" : undefined}
                    className={cn(
                      "block border bg-white px-3.5 py-3 hover:border-ink",
                      "border-line",
                      on && "lg:border-[1.5px] lg:border-ink",
                    )}
                  >
                    <span className="flex items-center gap-2 font-bold">
                      {t.from}
                      {t.unread && (
                        <span className="ml-auto inline-flex items-center gap-1 text-xs">
                          <span aria-hidden className="h-2 w-2 rounded-full bg-gel" /> New
                        </span>
                      )}
                    </span>
                    <span className="mt-1 block text-sm text-muted tnum">
                      {t.preview} · {t.when}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <section aria-labelledby="thread-title" className={cn("border border-line bg-white p-4 md:p-5", !selected && "max-lg:hidden")}>
          <BackLink href="/host/inbox" className="lg:hidden">
            Inbox
          </BackLink>
          <Display as="h2" className="text-[1.75rem]">
            <span id="thread-title">{active.from}</span>
          </Display>
          <ol className="mt-5 flex flex-col gap-3">
            {active.messages.map((m, i) => (
              <li
                key={i}
                className={cn(
                  "max-w-[80%] px-3.5 py-2.5",
                  m.from === "host" && "ml-auto border-[1.5px] border-ink bg-rev-blue",
                  m.from === "vendor" && "border-[1.5px] border-ink bg-white",
                  m.from === "system" && "mx-auto max-w-full bg-paper text-center text-sm",
                )}
              >
                <p className="tnum">{m.text}</p>
                <p className="mt-1 text-xs text-muted tnum">
                  {m.from === "host" ? "You" : m.from === "vendor" ? active.from : "MEHFLIX"} · {m.when}
                </p>
              </li>
            ))}
          </ol>
          <div className="mt-3">
            <Composer key={active.id} to={active.from} action={live ? sendMessage.bind(null, active.id) : undefined} />
          </div>
        </section>
      </div>

      <StateStrip empty="No messages yet" error="Couldn’t load your inbox" />
    </>
  );
}
