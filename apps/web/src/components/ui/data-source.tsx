import type { Loaded } from "@/lib/api/load";
import { cn } from "@/lib/cn";

/**
 * Small label shown when a screen is rendering demo data instead of live API data,
 * so sample content is never mistaken for real bookings or money.
 */
export function DataSourceBadge({ loaded, className }: { loaded: Pick<Loaded<unknown>, "source" | "reason">; className?: string }) {
  if (loaded.source === "api") return null;
  return (
    <p
      role="status"
      className={cn(
        "no-print mb-5 inline-flex max-w-full items-center gap-2 border-[1.5px] border-ink bg-rev-yellow px-3 py-1.5 text-sm font-bold",
        className,
      )}
    >
      <span aria-hidden>◷</span>
      <span>
        Demo data
        {loaded.reason && <span className="font-normal"> · {loaded.reason.replace(/ — showing demo data\.?$/, "").replace(/ — showing demo data/, "")}</span>}
      </span>
    </p>
  );
}
