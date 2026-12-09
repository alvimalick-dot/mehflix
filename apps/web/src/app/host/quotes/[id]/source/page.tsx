import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ButtonLink, Display, PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { BackLink, ScreenLabel, StickyActions } from "@/components/host-quotes/bits";
import { revisionTone } from "@/components/host-quotes/compare-card";
import { getHostQuote, loadDetail } from "@/lib/api/host";
import { cn, pkr } from "@/lib/cn";
import type { HostQuote } from "@/lib/types/host";

export const metadata: Metadata = { title: "Source quotes · MEHFLIX" };

export default async function SourceQuotesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const loaded = await loadDetail<HostQuote | null>(id, getHostQuote, `/host/quotes/${id}/source`);
  if (!loaded.ok) {
    return (
      <>
        <PageHeader crumbs={[{ label: "Quotes", href: "/host/quotes" }, { label: "Source quotes" }]} title="Source quotes" />
        <LoadError message={loaded.message} retryHref={`/host/quotes/${id}/source`} />
      </>
    );
  }
  const quote = loaded.data;
  if (!quote) notFound();
  const shown = quote.revisions.slice(-2);

  return (
    <>
      <ScreenLabel>02 / Source quote excerpts</ScreenLabel>
      <BackLink href={`/host/quotes/${quote.id}`}>Revision changes</BackLink>
      <Display className="text-[2.5rem] md:text-[4rem]">Source quotes</Display>
      <p className="mt-2 text-muted md:text-lg">{quote.vendor} · Read the quoted terms in context</p>

      <div className="mt-8 grid gap-5 md:grid-cols-2 md:gap-8">
        {shown.map((r) => (
          <article key={r.n} aria-labelledby={`rev-${r.n}`}>
            <h2 id={`rev-${r.n}`} className={cn("flex items-center justify-between px-3 py-3 font-bold tnum md:min-h-12", revisionTone(r.n))}>
              <span>Revision {r.n}</span>
              <span>{pkr(r.price)}</span>
            </h2>
            <div className="flex min-h-40 flex-col gap-5 border-[1.5px] border-t-0 border-ink bg-white px-3 py-3 tnum md:min-h-80">
              {r.excerpt.map((p, i) => (
                <p key={i} className="whitespace-pre-line">
                  {p}
                </p>
              ))}
            </div>
          </article>
        ))}
      </div>

      <p className="mt-10 text-muted">A missing term isn&rsquo;t a confirmed exclusion. Ask the vendor before accepting.</p>

      <StickyActions className="md:mt-14">
        <ButtonLink href={`/host/quotes/${quote.id}`} variant="secondary" className="md:min-w-52">
          Back to changes
        </ButtonLink>
        <ButtonLink href={`/host/inbox?thread=${quote.vendorSlug}`} variant="ghost" className="max-md:hidden">
          Ask {quote.vendor}
        </ButtonLink>
      </StickyActions>
    </>
  );
}
