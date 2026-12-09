"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

type DocState = { file: string; progress: number; error?: string };

/** Limits enforced by the API's documentUploadIntentSchema. */
export const DOC_MAX_MB = 10;
export const DOC_MIMES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

export const DOC_SLOTS = [
  { id: "gov-id", kind: "id", label: "Government ID", accept: ".pdf,image/jpeg,image/png,image/webp", hint: "Upload CNIC front", multiple: false },
  { id: "registration", kind: "business_reg", label: "Registration", accept: ".pdf,image/jpeg,image/png,image/webp", hint: "Upload registration", multiple: false },
  { id: "photos", kind: "photos", label: "Work photos", accept: "image/jpeg,image/png,image/webp", hint: "Upload recent event photos", multiple: true },
] as const;

export type DocSlotId = (typeof DOC_SLOTS)[number]["id"];

/** Files picked per slot, waiting to be uploaded when the application is submitted. */
export type PendingDocs = Partial<Record<DocSlotId, File[]>>;

/** Demo state from the boards (ID complete, registration at 75 %). */
const DEMO: Partial<Record<DocSlotId, DocState>> = {
  "gov-id": { file: "CNIC-front.pdf", progress: 100 },
  registration: { file: "SECP-registration.pdf", progress: 75 },
};

/**
 * Verification document list. Validates type and size of picked files (same limits as the API) and
 * reports them to the parent, which uploads them to signed URLs on submit.
 * `uploaded` marks slots that already have a document on the API; `progress` reflects an upload in flight.
 */
export function DocumentUploader({
  only,
  live,
  uploaded,
  progress,
  onChange,
}: {
  only?: string[];
  live?: boolean;
  uploaded?: Partial<Record<DocSlotId, string>>;
  progress?: Partial<Record<DocSlotId, number>>;
  onChange?: (pending: PendingDocs) => void;
}) {
  const [docs, setDocs] = useState<Partial<Record<DocSlotId, DocState>>>(() => {
    if (!live) return DEMO;
    const out: Partial<Record<DocSlotId, DocState>> = {};
    for (const [id, file] of Object.entries(uploaded ?? {})) out[id as DocSlotId] = { file: file!, progress: 100 };
    return out;
  });
  const [pending, setPending] = useState<PendingDocs>({});
  const [error, setError] = useState<{ title: string; body: string } | null>(null);

  function onPick(id: DocSlotId, files: FileList | null) {
    if (!files || files.length === 0) return;
    const list = Array.from(files).slice(0, 8);
    const tooBig = list.find((f) => f.size > DOC_MAX_MB * 1024 * 1024);
    const wrongType = list.find((f) => !DOC_MIMES.includes(f.type));
    if (tooBig || wrongType) {
      setError({
        title: "Upload didn’t finish",
        body: tooBig
          ? `${tooBig.name} exceeds the ${DOC_MAX_MB} MB upload limit. Choose a smaller file and try again.`
          : `${wrongType!.name} isn’t a PDF, JPG, PNG or WebP file. Choose another file.`,
      });
      return;
    }
    setError(null);
    const name = list.length > 1 ? `${list.length} photos` : list[0]!.name;
    // Live: the file is uploaded on submit, so show it as ready (0 %) until then.
    setDocs((d) => ({ ...d, [id]: { file: name, progress: live ? 0 : 100 } }));
    const next = { ...pending, [id]: list };
    setPending(next);
    onChange?.(next);
  }

  return (
    <div className="flex flex-col gap-3">
      {DOC_SLOTS.filter((d) => !only || only.includes(d.id)).map((d) => {
        const s = docs[d.id];
        const pct = progress?.[d.id] ?? s?.progress ?? 0;
        const queued = live && pending[d.id] && progress?.[d.id] === undefined;
        const inputId = `doc-${d.id}`;
        return (
          <div key={d.id} className="border border-line bg-white px-3 py-2.5">
            <div className="text-xs font-bold text-muted">{d.label}</div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[15px] tnum">
              {s ? (
                <>
                  <span>{s.file}</span>
                  {queued ? (
                    <span className="text-muted">Ready to upload</span>
                  ) : pct >= 100 ? (
                    <span>
                      <span aria-hidden>✓</span> Complete
                    </span>
                  ) : (
                    <span className="flex items-center gap-2">
                      <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-ink" />
                      <span>
                        <span className="sr-only">Uploading, </span>
                        {pct}%
                      </span>
                    </span>
                  )}
                  <label htmlFor={inputId} className="ml-auto inline-flex min-h-11 cursor-pointer items-center text-sm font-bold hover:underline">
                    Replace
                  </label>
                </>
              ) : (
                <label htmlFor={inputId} className="inline-flex min-h-11 cursor-pointer items-center gap-2 hover:underline">
                  <span aria-hidden>+</span> {d.hint}
                  {d.multiple && <span className="text-sm text-muted">(up to 8)</span>}
                </label>
              )}
              <input
                id={inputId}
                type="file"
                accept={d.accept}
                multiple={d.multiple}
                className="sr-only"
                aria-label={`${d.label} file`}
                onChange={(e) => onPick(d.id, e.target.files)}
              />
            </div>
          </div>
        );
      })}
      <div aria-live="polite">
        {error && (
          <div role="alert" className={cn("mt-6 border-[1.5px] border-error bg-rev-pink p-3")}>
            <p className="text-lg font-bold text-error">{error.title}</p>
            <p className="mt-1">{error.body}</p>
          </div>
        )}
      </div>
    </div>
  );
}
