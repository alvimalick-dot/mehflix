import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { buttonClass, Display } from "@/components/ui";
import { CallSheetCard } from "@/components/showday";
import { PrintButton } from "@/components/showday/print-button";
import { callSheetById, revisionOf } from "@/lib/mock-showday";
import Link from "next/link";

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ rev?: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const { rev } = await searchParams;
  const sheet = callSheetById(id);
  if (!sheet) return { title: "Call sheet" };
  return { title: `${sheet.event} · ${sheet.vendor} · Revision ${revisionOf(sheet, rev).n}` };
}

export default async function PrintCallSheetPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ rev?: string; from?: string }>;
}) {
  const { id } = await params;
  const { rev, from } = await searchParams;
  const sheet = callSheetById(id);
  if (!sheet) notFound();
  const revision = revisionOf(sheet, rev);
  const back =
    from === "partner"
      ? `/partner/call-sheets/${sheet.id}`
      : `/host/events/${sheet.eventId}/call-sheets?sheet=${sheet.id}&rev=${revision.n}`;

  return (
    <div className="mx-auto max-w-300 px-5 py-8 md:px-10 md:py-14 print:max-w-none print:p-0">
      <header className="no-print mb-6 md:mb-8">
        <Display className="text-[2.5rem] md:text-[4rem]">Print preview</Display>
        <p className="mt-2 text-muted tnum md:text-lg">Vendor copy · Revision {revision.n}</p>
      </header>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,595px)_minmax(0,1fr)] lg:gap-18">
        {/* A4 sheet: 210 × 297 */}
        <div className="border border-line bg-white p-4 sm:aspect-[210/297] sm:p-6 print:aspect-auto print:border-0 print:p-0">
          <CallSheetCard sheet={sheet} revision={revision} variant="print" className="sm:mt-10 print:mt-0" />
        </div>

        <section aria-labelledby="print-latest" className="no-print lg:pt-12">
          <Display as="h2" className="text-[1.75rem]">
            <span id="print-latest">Print the latest revision</span>
          </Display>
          <p className="mt-4 max-w-160 text-lg text-muted">
            This A4 copy includes call time, venue entrance, onsite contact and cue requirements. It excludes budgets,
            private notes, and other vendors.
          </p>
          {revision.n !== sheet.revisions[sheet.revisions.length - 1]!.n && (
            <p className="mt-4 border-[1.5px] border-ink bg-rev-yellow px-3 py-2 font-bold" role="note">
              Revision {sheet.revisions[sheet.revisions.length - 1]!.n} is newer than this copy.
            </p>
          )}
          <div className="mt-10 flex flex-col gap-3 sm:flex-row md:mt-24">
            <PrintButton className="sm:min-w-55" />
            <Link href={back} className={buttonClass("secondary", "lg", "sm:min-w-55")}>
              Back to call sheet
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
