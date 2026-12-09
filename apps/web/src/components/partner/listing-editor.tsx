"use client";

import { useState } from "react";
import { Button, Card, PageHeader } from "@/components/ui";
import { partner } from "@/lib/mock-partner";
import { BoxInput, BoxTextarea } from "./index";

/** Profile + package editor. Save buttons give an inline, announced confirmation. */
export function ListingEditor() {
  const [saved, setSaved] = useState<string | null>(null);
  const [photos, setPhotos] = useState(partner.photos);

  const save = (what: string) => (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(`${what} saved`);
  };

  return (
    <form id="listing" onSubmit={save("Listing changes")}>
      <PageHeader
        crumbs={[{ label: "Listing & packages" }, { label: "Partner" }]}
        title="Edit your listing"
        subtitle={`${partner.name} · Verified · ${partner.category}`}
        actions={
          <Button type="submit" className="w-full sm:w-52">
            Save changes
          </Button>
        }
      />
      <p role="status" aria-live="polite" className="-mt-4 mb-4 min-h-6 text-sm font-bold text-success">
        {saved && (
          <>
            <span aria-hidden>✓ </span>
            {saved}
          </>
        )}
      </p>

      <div className="grid items-stretch gap-5 lg:grid-cols-[1fr_1.08fr]">
        <Card title="Profile and gallery manager" className="flex flex-col" bodyClassName="flex flex-1 flex-col">
          <div className="mb-10 flex flex-col gap-3">
            <BoxInput label="Display name" name="displayName" defaultValue={partner.name} />
            <BoxInput label="Service cities" name="cities" defaultValue={partner.cities} />
            <BoxTextarea label="Description" name="description" defaultValue={partner.description} />
            <div className="border border-line bg-white px-3 py-2.5">
              <div className="text-xs font-bold text-muted">Gallery</div>
              <p className="mt-0.5 text-[15px] tnum">
                {String(photos).padStart(2, "0")} photos · Reorder or upload
              </p>
            </div>
          </div>
          <label className="mt-auto inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-ctl border-[1.5px] border-ink bg-white px-6 text-sm font-bold hover:bg-paper focus-within:outline-2 focus-within:outline-gel sm:w-52">
            Manage gallery
            <input
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={(e) => {
                const n = e.target.files?.length ?? 0;
                if (n) {
                  setPhotos((p) => p + n);
                  setSaved(`${n} photo${n > 1 ? "s" : ""} added`);
                }
              }}
            />
          </label>
        </Card>

        <Card title="Package and seasonal pricing" className="flex flex-col" bodyClassName="flex flex-1 flex-col">
          <fieldset className="mb-10 flex flex-col gap-3">
            <legend className="sr-only">Full production package</legend>
            <BoxInput label="Package" name="package" defaultValue="Full production" />
            <BoxInput label="Base price (PKR)" name="basePrice" inputMode="numeric" defaultValue="180,000" />
            <div className="grid gap-3 sm:grid-cols-[1fr_1.2fr]">
              <BoxInput label="Peak season rate (PKR)" name="peakPrice" inputMode="numeric" defaultValue="210,000" />
              <BoxInput label="Peak season" name="peakSeason" defaultValue="October–February" />
            </div>
            <BoxInput label="Included" name="included" defaultValue="PA, lighting, operators and teardown" />
          </fieldset>
          <Button
            type="button"
            className="mt-auto w-full sm:w-52"
            onClick={() => setSaved("Package saved")}
          >
            Save package
          </Button>
        </Card>
      </div>
    </form>
  );
}
