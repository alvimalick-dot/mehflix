"use client";

import { useState } from "react";
import { Button, Display } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { plans as demoPlans } from "@/lib/mock-partner";

type Plan = (typeof demoPlans)[number];

/**
 * Plan cards. Choosing a paid option shows a confirmation step before checkout.
 * The API has no subscription purchase endpoint yet, so "Continue to payment" only closes the step.
 */
export function PlanCards({ plans }: { plans: Plan[] }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const plan = plans.find((p) => p.id === chosen);
  return (
    <>
      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((p) => (
          <section
            key={p.id}
            aria-label={p.name}
            className={cn("flex min-h-112 flex-col p-4 md:p-5", p.dark ? "bg-ink text-white" : "border border-line bg-white")}
          >
            <Display as="h2" className={cn("text-xl md:text-[1.6rem]", p.dark && "text-white")}>
              {p.name}
            </Display>
            <p className={cn("mt-8 font-display text-[1.75rem] tnum", p.dark ? "text-white" : "text-ink")}>{p.price}</p>
            <ul className={cn("mt-10 flex flex-col gap-5 font-bold", p.dark ? "text-white/85" : "text-muted")}>
              {p.features.map((f) => (
                <li key={f} className="flex gap-2.5">
                  <span aria-hidden className={p.dark ? "text-white" : "text-ink"}>
                    ✓
                  </span>
                  {f}
                </li>
              ))}
            </ul>
            <div className="mt-auto pt-10">
              {p.current ? (
                <Button variant="secondary" disabled className="w-full disabled:border-line disabled:bg-white disabled:text-ink">
                  {p.cta}
                </Button>
              ) : (
                <Button className="w-full" onClick={() => setChosen(p.id)} aria-controls="plan-confirm">
                  {p.cta}
                </Button>
              )}
            </div>
          </section>
        ))}
      </div>

      <div id="plan-confirm" aria-live="polite">
        {plan && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-[1.5px] border-ink bg-white p-4">
            <p>
              <span className="font-bold">{plan.name}</span> · <span className="tnum">{plan.price}</span>. You’ll confirm payment on
              the next screen.
            </p>
            <div className="flex gap-3">
              <Button variant="secondary" onClick={() => setChosen(null)}>
                Cancel
              </Button>
              <Button onClick={() => setChosen(null)}>Continue to payment</Button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
