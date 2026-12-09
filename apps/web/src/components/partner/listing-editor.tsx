"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState, useTransition } from "react";
import { Button, Card, PageHeader } from "@/components/ui";
import {
  deletePackage,
  registerMedia,
  removeMedia,
  requestMediaUpload,
  savePackage,
  updateListing,
  type PartnerState,
} from "@/app/actions/partner";
import type { PartnerMedia, PartnerPackage } from "@/lib/types/partner";
import { BoxInput, BoxSelect, BoxTextarea } from "./index";

/** Media limits: the API accepts these types; storage caps uploads at 50 MB. Photos are kept small. */
const MEDIA_MIMES = ["image/jpeg", "image/png", "image/webp", "video/mp4"];
const PHOTO_MAX_MB = 10;
const VIDEO_MAX_MB = 50;

export type ListingProfile = {
  name: string;
  status: string;
  category: string;
  cities: string;
  description: string;
};

const fmtPrice = (n: number) => (n > 0 ? n.toLocaleString("en-PK") : "");

/**
 * Profile + package editor. Live: saves through server actions (profile PATCH, package CRUD, media
 * upload to signed URLs). Demo: save buttons give an inline, announced confirmation only.
 */
export function ListingEditor({
  live,
  vendorId,
  profile,
  packages,
  media,
}: {
  live: boolean;
  vendorId: string;
  profile: ListingProfile;
  packages: PartnerPackage[];
  media: PartnerMedia[];
}) {
  const router = useRouter();
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [demoPhotos, setDemoPhotos] = useState(media.length);
  const [selected, setSelected] = useState(packages[0]?.id ?? "");
  const [uploading, startUpload] = useTransition();

  const [listingState, listingAction, listingPending] = useActionState(updateListing, {} as PartnerState);
  const [packageState, packageAction, packagePending] = useActionState(savePackage, {} as PartnerState);
  const [deleteState, deleteAction, deletePending] = useActionState(deletePackage, {} as PartnerState);

  // Surface the latest action result in the shared status line.
  const show = (s: PartnerState) => {
    if (s.error) {
      setError(s.error);
      setSaved(null);
    } else if (s.info) {
      setSaved(s.info);
      setError(null);
    }
  };
  useEffect(() => show(listingState), [listingState]);
  useEffect(() => show(packageState), [packageState]);
  useEffect(() => show(deleteState), [deleteState]);

  // After a delete or create the package list changes: keep the selection valid.
  useEffect(() => {
    if (selected && !packages.some((p) => p.id === selected)) setSelected(packages[0]?.id ?? "");
  }, [packages, selected]);

  const pkg = packages.find((p) => p.id === selected);
  const photos = live ? media.length : demoPhotos;

  const demoSave = (what: string) => (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(`${what} saved`);
  };

  function uploadMedia(files: FileList | null) {
    const list = Array.from(files ?? []);
    if (!list.length) return;
    if (!live) {
      setDemoPhotos((p) => p + list.length);
      setSaved(`${list.length} photo${list.length > 1 ? "s" : ""} added`);
      return;
    }
    const bad = list.find((f) => !MEDIA_MIMES.includes(f.type));
    if (bad) return setError(`${bad.name} isn’t a JPG, PNG, WebP photo or MP4 video.`);
    const big = list.find((f) => f.size > (f.type === "video/mp4" ? VIDEO_MAX_MB : PHOTO_MAX_MB) * 1024 * 1024);
    if (big) return setError(`${big.name} is too large. Photos can be up to ${PHOTO_MAX_MB} MB and videos up to ${VIDEO_MAX_MB} MB.`);
    setError(null);
    startUpload(async () => {
      for (const file of list) {
        const intent = await requestMediaUpload(vendorId, file.type);
        if (intent.error || !intent.uploadUrl || !intent.path) return setError(intent.error ?? "Couldn’t start the upload.");
        let ok = false;
        try {
          ok = (await fetch(intent.uploadUrl, { method: "PUT", body: file, headers: { "Content-Type": file.type } })).ok;
        } catch {
          ok = false;
        }
        if (!ok) return setError(`${file.name} didn’t upload. Check your connection and try again.`);
        const reg = await registerMedia(vendorId, intent.path, file.type === "video/mp4" ? "video" : "gallery");
        if (reg.error) return setError(reg.error);
      }
      setSaved(`${list.length} file${list.length > 1 ? "s" : ""} added`);
      router.refresh();
    });
  }

  function remove(m: PartnerMedia) {
    startUpload(async () => {
      const res = await removeMedia(vendorId, m.id);
      if (res.error) setError(res.error);
      else {
        setSaved(res.info ?? "Removed");
        router.refresh();
      }
    });
  }

  return (
    <>
      {/* Package forms live outside the listing form (forms can't nest); inputs join them via form="…". */}
      <form id="package-form" action={live ? packageAction : undefined} onSubmit={live ? undefined : demoSave("Package")}>
        <input type="hidden" name="vendorId" value={vendorId} />
        <input type="hidden" name="packageId" value={pkg?.id ?? ""} />
      </form>
      <form id="package-delete" action={deleteAction}>
        <input type="hidden" name="vendorId" value={vendorId} />
        <input type="hidden" name="packageId" value={pkg?.id ?? ""} />
      </form>

      <form id="listing" action={live ? listingAction : undefined} onSubmit={live ? undefined : demoSave("Listing changes")}>
        <input type="hidden" name="vendorId" value={vendorId} />
        <PageHeader
          crumbs={[{ label: "Listing & packages" }, { label: "Partner" }]}
          title="Edit your listing"
          subtitle={`${profile.name} · ${profile.status} · ${profile.category}`}
          actions={
            <Button type="submit" className="w-full sm:w-52" loading={listingPending} loadingLabel="Saving…">
              Save changes
            </Button>
          }
        />
        <p role="status" aria-live="polite" className="-mt-4 mb-4 min-h-6 text-sm font-bold text-success">
          {saved && !error && (
            <>
              <span aria-hidden>✓ </span>
              {saved}
            </>
          )}
          {error && <span className="text-error">{error}</span>}
        </p>

        <div className="grid items-stretch gap-5 lg:grid-cols-[1fr_1.08fr]">
          <Card title="Profile and gallery manager" className="flex flex-col" bodyClassName="flex flex-1 flex-col">
            <div className="mb-10 flex flex-col gap-3">
              <BoxInput label="Display name" name="displayName" defaultValue={profile.name} />
              <BoxInput label="Service cities" name="cities" defaultValue={profile.cities} />
              <BoxTextarea label="Description" name="description" defaultValue={profile.description} />
              <div className="border border-line bg-white px-3 py-2.5">
                <div className="text-xs font-bold text-muted">Gallery</div>
                <p className="mt-0.5 text-[15px] tnum">
                  {String(photos).padStart(2, "0")} photos · {live ? "Upload or remove" : "Reorder or upload"}
                  {uploading && <span className="text-muted"> · Working…</span>}
                </p>
                {live && media.length > 0 && (
                  <ul className="mt-2 flex flex-wrap gap-2" aria-label="Gallery photos">
                    {media.map((m, i) => (
                      <li key={m.id} className="relative">
                        {m.kind === "video" ? (
                          <span className="flex size-16 items-center justify-center border border-line bg-paper text-xs font-bold">Video</span>
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element -- storage thumbnails from any configured host
                          <img src={m.url} alt={m.caption ?? `Gallery photo ${i + 1}`} className="size-16 border border-line object-cover" />
                        )}
                        <button
                          type="button"
                          onClick={() => remove(m)}
                          disabled={uploading}
                          className="absolute -right-2 -top-2 flex size-7 items-center justify-center rounded-full border border-ink bg-white text-sm font-bold hover:bg-paper"
                          aria-label={`Remove ${m.kind === "video" ? "video" : `photo ${i + 1}`}`}
                        >
                          <span aria-hidden>×</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            <label className="mt-auto inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-ctl border-[1.5px] border-ink bg-white px-6 text-sm font-bold hover:bg-paper focus-within:outline-2 focus-within:outline-gel sm:w-52">
              Manage gallery
              <input
                type="file"
                accept={live ? MEDIA_MIMES.join(",") : "image/*"}
                multiple
                className="sr-only"
                disabled={uploading}
                onChange={(e) => {
                  uploadMedia(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
          </Card>

          <Card title="Package and seasonal pricing" className="flex flex-col" bodyClassName="flex flex-1 flex-col">
            <fieldset className="mb-10 flex flex-col gap-3" key={selected || "new"}>
              <legend className="sr-only">{pkg?.name ?? "New package"}</legend>
              {live && (
                <BoxSelect label="Editing" value={selected} onChange={(e) => setSelected(e.target.value)}>
                  {packages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                  <option value="">New package</option>
                </BoxSelect>
              )}
              <BoxInput form="package-form" label="Package" name="package" defaultValue={pkg?.name ?? ""} />
              <BoxInput
                form="package-form"
                label="Base price (PKR)"
                name="basePrice"
                inputMode="numeric"
                defaultValue={fmtPrice(pkg?.price ?? 0)}
                placeholder="Leave empty to price on request"
              />
              {/* Seasonal pricing has no API endpoint yet (PackagePriceRule isn't exposed). */}
              <div className="grid gap-3 sm:grid-cols-[1fr_1.2fr]">
                <BoxInput label="Peak season rate (PKR)" name="peakPrice" inputMode="numeric" defaultValue={live ? "" : "210,000"} />
                <BoxInput label="Peak season" name="peakSeason" defaultValue={live ? "" : "October–February"} />
              </div>
              <BoxInput form="package-form" label="Included" name="included" defaultValue={pkg?.description ?? ""} />
            </fieldset>
            <div className="mt-auto flex flex-wrap items-center gap-3">
              <Button type="submit" form="package-form" className="w-full sm:w-52" loading={packagePending} loadingLabel="Saving…">
                Save package
              </Button>
              {live && pkg && (
                <Button type="submit" form="package-delete" variant="secondary" className="w-full sm:w-auto" loading={deletePending} loadingLabel="Deleting…">
                  Delete package
                </Button>
              )}
            </div>
          </Card>
        </div>
      </form>
    </>
  );
}
