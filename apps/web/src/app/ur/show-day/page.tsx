import type { Metadata } from "next";
import Link from "next/link";
import { CuePill } from "@/components/showday";
import { urShowDay as t } from "@/lib/mock-showday";
import { buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "ایونٹ کا دن" };

/** Urdu RTL show-day (mobile-first). Times lead on the right. */
export default function UrduShowDayPage() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-120 flex-col bg-paper">
      <div className="flex-1 px-4 pt-3">
        <nav aria-label="واپس" className="border-b-[1.5px] border-ink pb-1">
          <Link href="/host/events/brand-futures-2027" className="inline-flex min-h-11 items-center gap-2 text-sm text-gel hover:underline">
            {t.back} <span aria-hidden>→</span>
          </Link>
        </nav>

        <header className="mt-6">
          <h1 className="text-[2rem] font-bold leading-[1.9]">{t.title}</h1>
          <p className="text-sm text-muted">{t.subtitle}</p>
        </header>

        <section aria-label="ابھی اور اگلا" className="mt-4 grid grid-cols-2 bg-ink py-2 text-white">
          {[t.now, t.next].map((c, i) => (
            <div key={c.label} className={i === 1 ? "border-s border-white/80 px-3" : "px-3"}>
              <p className="text-xs">
                {c.label} · <span className="tnum">{c.time}</span>
              </p>
              <p className="text-xl font-bold leading-[2.2]">{c.title}</p>
            </div>
          ))}
        </section>

        <h2 className="mt-6 text-[1.6rem] font-bold leading-[1.9]">{t.cuesTitle}</h2>
        <table className="mt-1 w-full border-collapse">
          <caption className="sr-only">{t.cuesTitle}</caption>
          <tbody>
            {t.cues.map((c) => (
              <tr key={c.activity} className="border-b-[1.5px] border-ink">
                <th scope="row" className="w-19 border-e-[1.5px] border-ink px-2 py-2 text-start font-bold tnum">
                  {c.time}
                </th>
                <td className="bg-white/90 px-3 py-2">
                  <span className="block text-[15px]">{c.activity}</span>
                  <span className="block text-sm text-muted">{c.lead}</span>
                </td>
                <td className="bg-white/90 py-2 pe-3 text-end">
                  <CuePill status={c.status} label={c.label} className="font-normal" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <aside role="note" className="mt-5 border-[1.5px] border-ink bg-rev-yellow px-3 py-2 text-[15px]">
          <p>{t.risk.title}</p>
          <p>{t.risk.body}</p>
        </aside>
        <p className="mt-3 text-sm text-muted">{t.footer}</p>
      </div>

      <div className="sticky bottom-0 mt-6 border-t-[1.5px] border-ink bg-white px-4 py-4">
        <Link href="/host/events/brand-futures-2027/show-day?state=review-delay" className={buttonClass("primary", "md", "w-full text-base font-normal")}>
          {t.action}
        </Link>
      </div>
    </div>
  );
}
