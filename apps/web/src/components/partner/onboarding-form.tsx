"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Card, Display, PhoneInput } from "@/components/ui";
import { cn } from "@/lib/cn";
import { partner } from "@/lib/mock-partner";
import { BoxInput, BoxSelect, BoxTextarea, Chip } from "./index";
import { DocumentUploader } from "./documents";

const STEPS = [
  { title: "List your business", intro: "A listing is free. Upgrade for tools and visibility.", cta: "Continue" },
  { title: "Tell us about your crew", intro: "Your business details appear on your listing.", cta: "Continue" },
  { title: "Add verification files", intro: "Upload clear documents and recent work photos.", cta: "Submit for verification" },
];

/**
 * Desktop shows every section at once (two panels); phones walk through
 * three steps. The step is mirrored in ?step=N so it can be linked to.
 */
export function OnboardingForm({ initialStep }: { initialStep: number }) {
  const router = useRouter();
  const [step, setStep] = useState(initialStep);
  const s = STEPS[step - 1]!;

  function go(n: number) {
    setStep(n);
    window.history.replaceState(null, "", `/partner/onboarding?step=${n}`);
    window.scrollTo({ top: 0 });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (step < 3 && window.matchMedia("(max-width: 1023px)").matches) {
      go(step + 1);
      return;
    }
    router.push("/partner/verification?status=submitted");
  }

  /** Mobile: only the current step's group is visible. Desktop: all. */
  const group = (n: number) => cn(n === step ? "flex" : "hidden", "flex-col gap-3 lg:flex");

  return (
    <form onSubmit={submit} noValidate>
      {/* Phone / tablet step header */}
      <div className="mb-8 lg:hidden">
        <div className="flex items-center gap-3">
          {step > 1 && (
            <button type="button" onClick={() => go(step - 1)} className="min-h-11 min-w-11 border-[1.5px] border-ink font-bold" aria-label="Previous step">
              <span aria-hidden>‹</span>
            </button>
          )}
          <Chip>
            Step {step} of {STEPS.length}
          </Chip>
        </div>
        <Display className="mt-4 text-[2.25rem]">{s.title}</Display>
        <p className="mt-2 text-muted">{s.intro}</p>
      </div>

      <div className="grid items-stretch gap-5 lg:grid-cols-[1fr_0.85fr]">
        <Card title="Business and production details" className="max-lg:border-0 max-lg:bg-transparent max-lg:[&>div:first-child]:hidden" bodyClassName="max-lg:p-0 flex flex-col gap-3">
          <fieldset className={group(1)}>
            <legend className="sr-only">Category</legend>
            <div className="grid gap-3 sm:grid-cols-2 lg:order-2">
              <BoxSelect label="Category" name="category" defaultValue="sound">
                <option value="sound">Sound & lights</option>
                <option value="venue">Venue</option>
                <option value="stage">Stage & decor</option>
                <option value="catering">Catering</option>
              </BoxSelect>
              <BoxSelect label="Subtype" name="subtype" defaultValue="live">
                <option value="live">Live production</option>
                <option value="dj">DJ and party sound</option>
                <option value="conference">Conference AV</option>
              </BoxSelect>
            </div>
            <BoxTextarea
              label="Category-specific capacity"
              name="capacity"
              defaultValue={`PA capacity: 800 indoors / 1,200 outdoors\n${partner.crew}`}
              className="max-lg:mt-8 max-lg:border-[1.5px] max-lg:border-ink lg:order-3"
            />
          </fieldset>
          <fieldset className={cn(group(2), "lg:-order-1")}>
            <legend className="sr-only">Business details</legend>
            <BoxInput label="Business name" name="name" defaultValue={partner.name} autoComplete="organization" required />
            <div className="grid gap-3 sm:grid-cols-2">
              <BoxSelect label="Service city" name="city" defaultValue="Lahore">
                {["Lahore", "Islamabad", "Rawalpindi", "Karachi"].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </BoxSelect>
              <BoxInput label="Service radius" name="radius" defaultValue={partner.radius} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="biz-phone" className="text-xs font-bold text-muted">
                Business phone
              </label>
              <PhoneInput id="biz-phone" defaultValue={partner.phone} />
            </div>
          </fieldset>
        </Card>

        <Card title="Verification documents" className="flex flex-col max-lg:border-0 max-lg:bg-transparent max-lg:[&>div:first-child]:hidden" bodyClassName={cn("max-lg:p-0 flex-1 flex-col", step === 3 ? "flex" : "hidden lg:flex")}>
          <DocumentUploader />
          <div className="mt-auto hidden justify-end pt-16 lg:flex">
            <Button type="submit" className="w-60">
              Submit verification
            </Button>
          </div>
        </Card>
      </div>

      <div className="sticky bottom-20 mt-10 border-t border-line bg-white p-4 sm:bottom-0 lg:hidden">
        <Button type="submit" className="w-full">
          {s.cta}
        </Button>
      </div>
    </form>
  );
}
