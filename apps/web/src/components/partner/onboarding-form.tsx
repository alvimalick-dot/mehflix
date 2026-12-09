"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, Card, Display, PhoneInput } from "@/components/ui";
import { requestDocumentUpload, saveVendorDraft, submitForVerification } from "@/app/actions/partner";
import { cn } from "@/lib/cn";
import { BoxInput, BoxSelect, BoxTextarea, Chip } from "./index";
import { DOC_SLOTS, DocumentUploader, type DocSlotId, type PendingDocs } from "./documents";

const STEPS = [
  { title: "List your business", intro: "A listing is free. Upgrade for tools and visibility.", cta: "Continue" },
  { title: "Tell us about your crew", intro: "Your business details appear on your listing.", cta: "Continue" },
  { title: "Add verification files", intro: "Upload clear documents and recent work photos.", cta: "Submit for verification" },
];

export type OnboardingDefaults = {
  name: string;
  categorySlug: string;
  subtypeSlug: string;
  citySlug: string;
  radius: string;
  phone: string;
  capacity: string;
};

type Option = { slug: string; name: string };

/**
 * Desktop shows every section at once (two panels); phones walk through
 * three steps. The step is mirrored in ?step=N so it can be linked to.
 *
 * Live (signed in): submitting saves the vendor draft, uploads picked files straight to signed
 * storage URLs, then submits the application. Demo: it only walks to the verification screen.
 */
export function OnboardingForm({
  initialStep,
  live,
  vendorId: initialVendorId,
  defaults,
  categories,
  cities,
  uploaded,
}: {
  initialStep: number;
  live: boolean;
  vendorId: string | null;
  defaults: OnboardingDefaults;
  categories: (Option & { subtypes: Option[] })[];
  cities: Option[];
  uploaded: Partial<Record<DocSlotId, string>>;
}) {
  const router = useRouter();
  const [step, setStep] = useState(initialStep);
  const [category, setCategory] = useState(defaults.categorySlug || categories[0]?.slug || "");
  const [vendorId, setVendorId] = useState(initialVendorId);
  const [pending, setPending] = useState<PendingDocs>({});
  const [progress, setProgress] = useState<Partial<Record<DocSlotId, number>>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, startTransition] = useTransition();
  const s = STEPS[step - 1]!;
  const subtypes = categories.find((c) => c.slug === category)?.subtypes ?? [];

  function go(n: number) {
    setStep(n);
    window.history.replaceState(null, "", `/partner/onboarding?step=${n}`);
    window.scrollTo({ top: 0 });
  }

  /** Upload every picked file: signed URL from the API (server action), then PUT straight to storage. */
  async function uploadAll(id: string): Promise<string | null> {
    for (const slot of DOC_SLOTS) {
      const files = pending[slot.id];
      if (!files?.length) continue;
      setProgress((p) => ({ ...p, [slot.id]: 0 }));
      for (const [i, file] of files.entries()) {
        const intent = await requestDocumentUpload(id, { kind: slot.kind, mime: file.type, sizeBytes: file.size });
        if (intent.error || !intent.uploadUrl) return intent.error ?? "Couldn’t start the upload.";
        let ok = false;
        try {
          const res = await fetch(intent.uploadUrl, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
          ok = res.ok;
        } catch {
          ok = false;
        }
        if (!ok) return `${file.name} didn’t upload. Check your connection and try again.`;
        setProgress((p) => ({ ...p, [slot.id]: Math.round(((i + 1) / files.length) * 100) }));
      }
    }
    setPending({});
    return null;
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (step < 3 && window.matchMedia("(max-width: 1023px)").matches) {
      go(step + 1);
      return;
    }
    if (!live) {
      router.push("/partner/verification?status=submitted");
      return;
    }
    const form = new FormData(e.currentTarget);
    setError(null);
    startTransition(async () => {
      const saved = await saveVendorDraft(vendorId, form);
      if (saved.error || !saved.vendorId) {
        setError(saved.error ?? "Couldn’t save your business details.");
        return;
      }
      setVendorId(saved.vendorId);
      const uploadError = await uploadAll(saved.vendorId);
      if (uploadError) {
        setError(uploadError);
        return;
      }
      const res = await submitForVerification(saved.vendorId); // redirects on success
      if (res?.error) setError(res.error);
    });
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
              <BoxSelect label="Category" name="category" value={category} onChange={(e) => setCategory(e.target.value)}>
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </BoxSelect>
              <BoxSelect label="Subtype" name="subtype" key={category} defaultValue={category === defaults.categorySlug ? defaults.subtypeSlug : ""}>
                {subtypes.length === 0 && <option value="">None</option>}
                {subtypes.map((t) => (
                  <option key={t.slug} value={t.slug}>
                    {t.name}
                  </option>
                ))}
              </BoxSelect>
            </div>
            <BoxTextarea
              label="Category-specific capacity"
              name="capacity"
              defaultValue={defaults.capacity}
              className="max-lg:mt-8 max-lg:border-[1.5px] max-lg:border-ink lg:order-3"
            />
          </fieldset>
          <fieldset className={cn(group(2), "lg:-order-1")}>
            <legend className="sr-only">Business details</legend>
            <BoxInput label="Business name" name="name" defaultValue={defaults.name} autoComplete="organization" required />
            <div className="grid gap-3 sm:grid-cols-2">
              <BoxSelect label="Service city" name="city" defaultValue={defaults.citySlug || cities[0]?.slug}>
                {cities.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </BoxSelect>
              <BoxInput label="Service radius" name="radius" defaultValue={defaults.radius} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="biz-phone" className="text-xs font-bold text-muted">
                Business phone
              </label>
              <PhoneInput id="biz-phone" name="phone" defaultValue={defaults.phone} />
            </div>
          </fieldset>
        </Card>

        <Card title="Verification documents" className="flex flex-col max-lg:border-0 max-lg:bg-transparent max-lg:[&>div:first-child]:hidden" bodyClassName={cn("max-lg:p-0 flex-1 flex-col", step === 3 ? "flex" : "hidden lg:flex")}>
          <DocumentUploader live={live} uploaded={uploaded} progress={progress} onChange={setPending} />
          {error && (
            <p role="alert" className="mt-4 border-[1.5px] border-error bg-rev-pink p-3 font-bold text-error">
              {error}
            </p>
          )}
          <div className="mt-auto hidden justify-end pt-16 lg:flex">
            <Button type="submit" className="w-60" loading={busy} loadingLabel="Submitting…" disabled={busy}>
              Submit verification
            </Button>
          </div>
        </Card>
      </div>

      <div className="sticky bottom-20 mt-10 border-t border-line bg-white p-4 sm:bottom-0 lg:hidden">
        <Button type="submit" className="w-full" loading={busy && step === 3} loadingLabel="Submitting…" disabled={busy}>
          {s.cta}
        </Button>
      </div>
    </form>
  );
}
