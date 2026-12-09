"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, Field, Input, PageHeader, Select, Textarea } from "@/components/ui";
import {
  deletePackage,
  registerMedia,
  removeMedia,
  requestMediaUpload,
  savePackage,
  updateListing,
  type PartnerState,
} from "@/app/actions/partner";
import type { VendorProfile } from "@/lib/api/vendor-portal";

const MEDIA_MIMES = ["image/jpeg", "image/png", "image/webp", "video/mp4"];
const UNITS = ["per_event", "per_head", "per_dish", "per_day"] as const;
const allowedPricingModes = (slug: string) => {
  if (slug === "venues") return ["starting_from"];
  if (slug === "catering") return ["range"];
  if (slug === "stage_decor") return ["on_request"];
  return ["starting_from", "on_request"];
};
const unitLabel = (unit: string) => ({
  per_event: "per event",
  per_head: "per head",
  per_dish: "per dish",
  per_day: "per day",
}[unit] ?? unit.replaceAll("_", " "));

export function ListingEditor({ profile }: { profile: VendorProfile }) {
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState(profile.packages[0]?.id ?? "");
  const [mode, setMode] = useState(profile.packages[0]?.pricingMode ?? allowedPricingModes(profile.category.slug)[0]!);
  const [minPrice, setMinPrice] = useState(profile.packages[0]?.priceAmount ? String(Number(profile.packages[0].priceAmount) / 100) : "");
  const [maxPrice, setMaxPrice] = useState(profile.packages[0]?.priceMaxAmount ? String(Number(profile.packages[0].priceMaxAmount) / 100) : "");
  const [unit, setUnit] = useState(profile.packages[0]?.priceUnit ?? (profile.category.slug === "catering" ? "per_head" : "per_event"));
  const [busy, startBusy] = useTransition();
  const [profileState, profileAction, profilePending] = useActionState(updateListing, {} as PartnerState);
  const [packageState, packageAction, packagePending] = useActionState(savePackage, {} as PartnerState);
  const [deleteState, deleteAction, deletePending] = useActionState(deletePackage, {} as PartnerState);
  const packageItem = profile.packages.find((item) => item.id === selected);
  const modes = allowedPricingModes(profile.category.slug);
  const currentMode = modes.includes(mode) ? mode : modes[0]!;

  useEffect(() => {
    const current = profile.packages.find((item) => item.id === selected);
    setMode(current?.pricingMode ?? modes[0]!);
    setMinPrice(current?.priceAmount ? String(Number(current.priceAmount) / 100) : "");
    setMaxPrice(current?.priceMaxAmount ? String(Number(current.priceMaxAmount) / 100) : "");
    setUnit(current?.priceUnit ?? (profile.category.slug === "catering" ? "per_head" : "per_event"));
  }, [selected, profile.packages, profile.category.slug]);

  useEffect(() => {
    const state = [profileState, packageState, deleteState].find((item) => item.error || item.info);
    if (!state) return;
    setError(state.error ?? null);
    setNotice(state.info ?? null);
    if (state.info) router.refresh();
  }, [profileState, packageState, deleteState, router]);

  function upload(files: FileList | null) {
    const list = Array.from(files ?? []);
    if (!list.length) return;
    const invalid = list.find((file) => !MEDIA_MIMES.includes(file.type) || file.size > (file.type === "video/mp4" ? 50 : 10) * 1024 * 1024);
    if (invalid) {
      setError(`${invalid.name} is not an allowed file type or is too large.`);
      return;
    }
    startBusy(async () => {
      for (const file of list) {
        const intent = await requestMediaUpload(profile.id, file.type);
        if (intent.error || !intent.uploadUrl || !intent.path) {
          setError(intent.error ?? "Couldn’t create the upload link.");
          return;
        }
        try {
          const response = await fetch(intent.uploadUrl, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
          if (!response.ok) {
            setError(`Couldn’t upload ${file.name}.`);
            return;
          }
        } catch {
          setError(`Couldn’t upload ${file.name}. Check your connection.`);
          return;
        }
        const saved = await registerMedia(profile.id, intent.path, file.type === "video/mp4" ? "video" : "gallery");
        if (saved.error) {
          setError(saved.error);
          return;
        }
      }
      setError(null);
      setNotice("Gallery updated.");
      router.refresh();
    });
  }

  function removePhoto(mediaId: string) {
    startBusy(async () => {
      const result = await removeMedia(profile.id, mediaId);
      if (result.error) setError(result.error);
      else {
        setNotice("Gallery item removed.");
        router.refresh();
      }
    });
  }

  const preview = currentMode === "on_request"
    ? "Priced by the Mehflix team"
    : currentMode === "range"
      ? `${minPrice ? `PKR ${Number(minPrice).toLocaleString("en-PK")}` : "PKR —"} – ${maxPrice ? `PKR ${Number(maxPrice).toLocaleString("en-PK")}` : "—"} ${unitLabel(unit)}`
      : `Starting from ${minPrice ? `PKR ${Number(minPrice).toLocaleString("en-PK")}` : "PKR —"} ${unitLabel(unit)}`;

  return (
    <>
      <form id="listing-profile" action={profileAction}>
        <input type="hidden" name="vendorId" value={profile.id} />
        <PageHeader
          crumbs={[{ label: "Listing & packages" }, { label: "Partner" }]}
          title="Edit your listing"
          subtitle={`${profile.businessName} · ${profile.category.name} · ${profile.verificationStatus.replaceAll("_", " ")}`}
          actions={<Button type="submit" className="w-full sm:w-48" loading={profilePending} loadingLabel="Saving…">Save profile</Button>}
        />
        <p role="status" aria-live="polite" className="mb-4 text-sm font-bold">
          {error && <span className="text-error">{error}</span>}
          {!error && notice && <span className="text-success">{notice}</span>}
        </p>
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <Card title="Business profile">
            <div className="flex flex-col gap-3">
              <Field label="Business name" htmlFor="listing-name"><Input id="listing-name" name="displayName" defaultValue={profile.businessName} required minLength={2} /></Field>
              <Field label="Description" htmlFor="listing-description"><Textarea id="listing-description" name="description" defaultValue={profile.description ?? ""} maxLength={4000} /></Field>
              <Field label="What you offer" htmlFor="listing-offers"><Textarea id="listing-offers" name="offers" defaultValue={String(profile.fields.offers ?? "")} maxLength={2000} /></Field>
              <Field label="Service cities" htmlFor="listing-cities"><Input id="listing-cities" name="cities" defaultValue={String(profile.fields.serviceCities ?? profile.city.name)} /></Field>
              <p className="text-sm text-muted">Your phone number and address are private and are not shown to customers. The Mehflix team coordinates communication.</p>
            </div>
          </Card>

          <Card title="Gallery">
            <p className="text-sm text-muted">Add real work photos to help the Mehflix team understand your service.</p>
            <label className="mt-4 inline-flex min-h-11 cursor-pointer items-center justify-center border border-ink bg-white px-4 text-sm font-bold hover:bg-paper">
              Upload photos or video
              <input type="file" accept={MEDIA_MIMES.join(",")} multiple className="sr-only" disabled={busy} onChange={(event) => { upload(event.target.files); event.currentTarget.value = ""; }} />
            </label>
            {profile.media.length > 0 ? (
              <ul className="mt-4 grid grid-cols-3 gap-3">
                {profile.media.map((media) => (
                  <li key={media.id} className="relative">
                    {media.kind === "video" ? (
                      <div className="flex aspect-square items-center justify-center border border-line bg-paper text-sm">Video</div>
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={media.url} alt={media.caption ?? "Vendor work"} className="aspect-square w-full border border-line object-cover" />
                    )}
                    <button type="button" disabled={busy} onClick={() => removePhoto(media.id)} className="mt-1 min-h-9 w-full text-sm font-bold underline underline-offset-4">Remove</button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-muted">No gallery items uploaded yet.</p>
            )}
          </Card>
        </div>
      </form>

      <section className="mt-5 grid items-start gap-5 lg:grid-cols-2">
        <Card title="Packages and category pricing">
          <form id="vendor-package" action={packageAction} className="flex flex-col gap-3">
            <input type="hidden" name="vendorId" value={profile.id} />
            <input type="hidden" name="packageId" value={packageItem?.id ?? ""} />
            <Field label="Editing package" htmlFor="package-select">
              <Select id="package-select" value={selected} onChange={(event) => setSelected(event.target.value)}>
                {profile.packages.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                <option value="">New package</option>
              </Select>
            </Field>
            <Field label="Package name" htmlFor="package-name"><Input id="package-name" name="package" key={`name-${selected}`} defaultValue={packageItem?.name ?? ""} required minLength={2} maxLength={160} /></Field>
            {modes.length > 1 && (
              <Field label="Pricing mode" htmlFor="package-mode">
                <Select id="package-mode" name="pricingMode" value={currentMode} onChange={(event) => setMode(event.target.value)}>
                  {modes.map((item) => <option key={item} value={item}>{item === "starting_from" ? "Starting from" : "Priced by Mehflix team"}</option>)}
                </Select>
              </Field>
            )}
            {modes.length === 1 && <input type="hidden" name="pricingMode" value={currentMode} />}
            {currentMode !== "on_request" && (
              <>
                <Field label={currentMode === "range" ? "Minimum price (PKR)" : "Starting price (PKR)"} htmlFor="package-min">
                  <Input id="package-min" name="priceMin" type="number" min="0" step="0.01" value={minPrice} onChange={(event) => setMinPrice(event.target.value)} required />
                </Field>
                {currentMode === "range" && (
                  <Field label="Maximum price (PKR)" htmlFor="package-max">
                    <Input id="package-max" name="priceMax" type="number" min="0" step="0.01" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} required />
                  </Field>
                )}
                <Field label="Unit" htmlFor="package-unit">
                  <Select id="package-unit" name="priceUnit" value={unit} onChange={(event) => setUnit(event.target.value)}>
                    {(profile.category.slug === "catering" ? ["per_head", "per_dish"] : UNITS).map((value) => <option key={value} value={value}>{unitLabel(value)}</option>)}
                  </Select>
                </Field>
              </>
            )}
            {profile.category.slug === "venues" && <p className="text-sm text-muted">Venue pricing is place only — food and decor are not included.</p>}
            {profile.category.slug === "catering" && <p className="text-sm text-muted">Add optional menu or dish lines in the package description.</p>}
            {profile.category.slug === "stage_decor" && <p className="text-sm text-muted">Priced by the Mehflix team based on your event requirements.</p>}
            <Field label={profile.category.slug === "catering" ? "Package details / menu or dish lines" : "Package details"} htmlFor="package-included">
              <Textarea id="package-included" name="included" key={`description-${selected}`} defaultValue={packageItem?.description ?? ""} maxLength={2000} />
            </Field>
            <Button type="submit" loading={packagePending} loadingLabel="Saving…">Save package</Button>
          </form>
          {packageItem && (
            <form action={deleteAction} className="mt-3">
              <input type="hidden" name="vendorId" value={profile.id} />
              <input type="hidden" name="packageId" value={packageItem.id} />
              <Button type="submit" variant="secondary" loading={deletePending} loadingLabel="Deleting…">Delete package</Button>
            </form>
          )}
        </Card>
        <Card title="Customer price preview">
          <p aria-live="polite" className="text-xl font-bold">{preview}</p>
          <p className="mt-2 text-sm text-muted">
            {currentMode === "on_request" ? "The customer sees that the Mehflix team will price this service." : "This is an indicative listing price. The Mehflix team confirms availability and the final customer proposal."}
          </p>
        </Card>
      </section>
    </>
  );
}
