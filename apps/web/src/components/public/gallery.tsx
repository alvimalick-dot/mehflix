"use client";

import Image from "next/image";
import { useState } from "react";

/** Vendor gallery hero: one photo at a time with a "01 / 04 · Gallery" counter chip and prev/next. */
export function Gallery({ images, name }: { images: string[]; name: string }) {
  const [i, setI] = useState(0);
  const n = images.length;
  const pad = (x: number) => String(x).padStart(2, "0");
  const go = (d: number) => setI((cur) => (cur + d + n) % n);
  return (
    <section aria-roledescription="carousel" aria-label={`${name} gallery`} className="relative">
      <Image
        src={images[i]}
        alt={`${name}, photo ${i + 1} of ${n}`}
        width={1320}
        height={476}
        priority
        sizes="(min-width: 1024px) 880px, 100vw"
        className="aspect-[4/3] w-full object-cover sm:aspect-[881/318]"
      />
      <p
        aria-live="polite"
        className="absolute bottom-3 left-3 inline-flex min-h-8 items-center gap-2 rounded-full bg-rev-blue px-3.5 text-xs font-bold tnum sm:bottom-5 sm:left-5"
      >
        {pad(i + 1)} / {pad(n)} <span aria-hidden>·</span> Gallery
      </p>
      {n > 1 && (
        <div className="absolute bottom-3 right-3 flex gap-2 sm:bottom-5 sm:right-5">
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label="Previous photo"
            className="h-11 w-11 border-[1.5px] border-ink bg-white font-bold hover:bg-paper"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            aria-label="Next photo"
            className="h-11 w-11 border-[1.5px] border-ink bg-white font-bold hover:bg-paper"
          >
            ›
          </button>
        </div>
      )}
    </section>
  );
}
