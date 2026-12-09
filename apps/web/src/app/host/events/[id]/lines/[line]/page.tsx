import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LineDetail } from "@/components/host/line-detail";
import { Breadcrumb, StatusPill } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { loadHostEvent } from "@/lib/api/host";
import { cn } from "@/lib/cn";

type Params = Promise<{ id: string; line: string }>;

async function resolve(id: string, line: string) {
  const loaded = await loadHostEvent(id);
  const view = loaded.ok ? loaded.data : null;
  const idx = Number(line) - 1;
  const l = view?.event.lines[idx];
  return { loaded, r: view && l ? { event: view.event, x: view.extras, idx, line: l } : null };
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id, line } = await params;
  const { r } = await resolve(id, line);
  return { title: r ? `${r.line.activity} · ${r.event.name}` : "Run sheet line" };
}

export default async function LinePage({ params }: { params: Params }) {
  const { id, line } = await params;
  const { loaded, r } = await resolve(id, line);
  if (!loaded.ok) {
    return (
      <div>
        <Breadcrumb items={[{ label: "My events", href: "/host/events" }, { label: "Run sheet line" }]} className="mb-6" />
        <LoadError message={loaded.message} retryHref={`/host/events/${id}/lines/${line}`} />
      </div>
    );
  }
  if (!r) notFound();
  const { event, idx, x } = r;
  const back = `/host/events/${event.id}`;

  return (
    <div>
      <Breadcrumb
        items={[
          { label: "My events", href: "/host/events" },
          { label: event.name, href: back },
          { label: r.line.activity },
        ]}
        className="mb-6"
      />

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,620px)_1fr]">
        <LineDetail line={r.line} vendors={x.lineVendors[idx] ?? []} closeHref={back} />

        <nav aria-label="Run sheet lines" className="border-[1.5px] border-ink bg-white">
          <h2 className="bg-ink px-4 py-3 font-bold text-white tnum">
            Run sheet <span aria-hidden>/</span> {x.dayLabel}
          </h2>
          <ul>
            {event.lines.map((l, i) => (
              <li key={i} className="border-b border-line last:border-b-0">
                <Link
                  href={`/host/events/${event.id}/lines/${i + 1}`}
                  aria-current={i === idx ? "page" : undefined}
                  className={cn(
                    "flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5",
                    i === idx ? "bg-paper" : "hover:bg-paper/60",
                  )}
                >
                  <span className="w-12 font-bold tnum">{l.time}</span>
                  <span className="flex-1 font-bold">{l.activity}</span>
                  <StatusPill status={l.status} label={l.statusLabel} className="min-h-7 text-xs" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}
