"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

type DocState = { file: string; progress: number; error?: string };

const MAX_MB = 8;

const DOCS = [
  { id: "gov-id", label: "Government ID", accept: ".pdf,image/*", hint: "Upload CNIC front", multiple: false },
  { id: "registration", label: "Registration", accept: ".pdf,image/*", hint: "Upload registration", multiple: false },
  { id: "photos", label: "Work photos", accept: "image/*", hint: "Upload recent event photos", multiple: true },
] as const;

/**
 * Verification document upload list. Starts from the demo state on the boards
 * (ID complete, registration at 75 %), and validates the size of new files.
 */
export function DocumentUploader({ only }: { only?: string[] }) {
  const [docs, setDocs] = useState<Record<string, DocState | undefined>>({
    "gov-id": { file: "CNIC-front.pdf", progress: 100 },
    registration: { file: "SECP-registration.pdf", progress: 75 },
  });
  const [error, setError] = useState<{ title: string; body: string } | null>(null);

  function onPick(id: string, files: FileList | null) {
    if (!files || files.length === 0) return;
    const list = Array.from(files);
    const tooBig = list.find((f) => f.size > MAX_MB * 1024 * 1024);
    if (tooBig) {
      setError({
        title: "Upload didn’t finish",
        body: `${tooBig.name} exceeds the ${MAX_MB} MB upload limit. Choose a smaller file and try again.`,
      });
      return;
    }
    setError(null);
    const name = list.length > 1 ? `${list.length} photos` : list[0]!.name;
    setDocs((d) => ({ ...d, [id]: { file: name, progress: 100 } }));
  }

  return (
    <div className="flex flex-col gap-3">
      {DOCS.filter((d) => !only || only.includes(d.id)).map((d) => {
        const s = docs[d.id];
        const inputId = `doc-${d.id}`;
        return (
          <div key={d.id} className="border border-line bg-white px-3 py-2.5">
            <div className="text-xs font-bold text-muted">{d.label}</div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[15px] tnum">
              {s ? (
                <>
                  <span>{s.file}</span>
                  {s.progress >= 100 ? (
                    <span>
                      <span aria-hidden>✓</span> Complete
                    </span>
                  ) : (
                    <span className="flex items-center gap-2">
                      <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-ink" />
                      <span>
                        <span className="sr-only">Uploading, </span>
                        {s.progress}%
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
