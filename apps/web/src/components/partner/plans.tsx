"use client";

import { Display } from "@/components/ui";
import { cn } from "@/lib/cn";

type Plan = { id: string; name: string; price: string; features: string[] };

export function PlanCards({ plans }: { plans: Plan[] }) {
  return (
    <>
      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((p) => (
          <section
            key={p.id}
            aria-label={p.name}
            className={cn("flex min-h-80 flex-col p-4 md:p-5", plans[1]?.id === p.id ? "bg-ink text-white" : "border border-line bg-white")}
          >
            <Display as="h2" className={cn("text-xl md:text-[1.6rem]", plans[1]?.id === p.id && "text-white")}>
              {p.name}
            </Display>
            <p className={cn("mt-8 font-display text-[1.75rem] tnum", plans[1]?.id === p.id ? "text-white" : "text-ink")}>{p.price}</p>
            <ul className={cn("mt-8 flex flex-col gap-4 font-bold", plans[1]?.id === p.id ? "text-white/85" : "text-muted")}>
              {p.features.map((f) => (
                <li key={f} className="flex gap-2.5">
                  <span aria-hidden className={plans[1]?.id === p.id ? "text-white" : "text-ink"}>
                    ✓
                  </span>
                  {f}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <p className="mt-5 text-sm text-muted">Subscription changes and billing are arranged through Mehflix. Online checkout is not available here.</p>
    </>
  );
}
