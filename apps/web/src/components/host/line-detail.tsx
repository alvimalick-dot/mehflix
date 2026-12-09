import { ButtonLink, Display } from "@/components/ui";
import type { RunLine } from "@/components/ui/production";
import { cn } from "@/lib/cn";
import { statusBand, statusText } from "@/lib/mock-host";
import type { LineVendor } from "@/lib/types/host";

/** Run-sheet line details: title, call time, status band, vendors, close. */
export function LineDetail({
  line,
  vendors,
  closeHref,
  className,
}: {
  line: RunLine;
  vendors: LineVendor[];
  closeHref: string;
  className?: string;
}) {
  const label = line.statusLabel ?? statusText[line.status];
  const primary =
    line.status === "quotes"
      ? { label: "Compare quotes", href: line.href ?? "/host/quotes/compare" }
      : line.status === "add"
        ? { label: "Find vendors", href: "/search" }
        : line.status === "booked" || line.status === "paid"
          ? { label: "View booking", href: line.href ?? "/host/bookings/MF-204" }
          : line.href
            ? { label: "View booking", href: line.href }
            : null;

  return (
    <article
      aria-labelledby="line-title"
      className={cn("flex flex-col border-[1.5px] border-ink bg-white px-4 pb-4 pt-3 sm:min-h-104 sm:px-4 sm:pt-6", className)}
    >
      <span aria-hidden className="mx-auto mb-5 block h-0.75 w-11 rounded-full bg-line sm:hidden" />
      <Display className="text-[2.5rem] leading-none">
        <span id="line-title">{line.activity}</span>
      </Display>
      <p className="mt-3 text-muted">
        <span className="tnum">{line.time}</span> · {line.slot}
      </p>

      <p className={cn("mt-4 border-[1.5px] border-ink px-2.5 py-1.5 font-bold", statusBand[line.status])}>
        <span className="sr-only">Status: </span>
        {label}
      </p>

      {vendors.length > 0 ? (
        <ul className="mt-3 border-t border-line">
          {vendors.map((v) => (
            <li key={v.name} className="border-b border-line py-2 last:border-b-0">
              <p className="font-bold">{v.name}</p>
              <p className="text-sm text-muted tnum">{v.detail}</p>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-3 border-t border-line py-2">
          <p className="font-bold">No vendors yet</p>
          <p className="text-sm text-muted">
            Add {line.slot === "Artists" ? "an artist" : "a vendor"} to this line to request quotes.
          </p>
        </div>
      )}

      <div className="mt-auto flex flex-col gap-3 pt-8">
        {primary && (
          <ButtonLink href={primary.href} className="w-full">
            {primary.label}
          </ButtonLink>
        )}
        <ButtonLink href={closeHref} variant="secondary" className="w-full">
          Close
        </ButtonLink>
      </div>
    </article>
  );
}
