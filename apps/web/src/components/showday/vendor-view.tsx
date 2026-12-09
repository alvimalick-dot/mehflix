import { ActionBar, ActionLink, AckBanner, CallSheetCard, ShowHeader } from "@/components/showday";
import type { CallSheet, CallSheetRevision } from "@/lib/types/showday";

/**
 * The recipient's view of a call sheet: acknowledgement requested → acknowledged.
 * Used by the host's "Preview vendor view" and by the partner workspace.
 */
export function VendorAckView({
  sheet,
  revision,
  acknowledged,
  ackHref,
  done,
  back,
  printHref,
}: {
  sheet: CallSheet;
  revision: CallSheetRevision;
  acknowledged: boolean;
  /** Where "Acknowledge Revision n" leads. */
  ackHref: string;
  /** Primary action once acknowledged (or when nothing needs acknowledging). */
  done: { href: string; label: string };
  back?: { href: string; label: string };
  printHref?: string;
}) {
  const needsAck = Boolean(revision.change);
  const subtitle = `${sheet.event} · ${sheet.vendor}`;

  if (!needsAck) {
    return (
      <div className="md:pb-10">
        <ShowHeader back={back} eyebrow="Vendor call sheet" title={`${sheet.cue} call`} subtitle={subtitle} />
        <div className="max-w-182.5">
          <CallSheetCard sheet={sheet} revision={revision} />
        </div>
        <ActionBar className="md:mt-8">
          <ActionLink href={done.href}>{done.label}</ActionLink>
          {printHref && (
            <ActionLink href={printHref} variant="secondary">
              Print view
            </ActionLink>
          )}
        </ActionBar>
      </div>
    );
  }

  return (
    <div className="md:pb-10">
      {acknowledged ? (
        <ShowHeader back={back} title="Acknowledged" subtitle={subtitle} />
      ) : (
        <ShowHeader eyebrow="Vendor call sheet" title={`${sheet.cue} update`} subtitle={subtitle} />
      )}
      <div className="flex max-w-182.5 flex-col gap-4">
        {acknowledged ? (
          <AckBanner
            tone="blue"
            title={`✓ Revision ${revision.n} acknowledged`}
            body={`${sheet.vendor} · ${revision.acknowledgedAt ?? revision.updated}`}
          />
        ) : (
          <AckBanner
            tone="yellow"
            title={`Revision ${revision.n} · Acknowledgement requested`}
            body={`The producer has changed your ${sheet.cue.toLowerCase()} time.`}
          />
        )}
        <CallSheetCard sheet={sheet} revision={revision} />
      </div>
      <ActionBar className="md:mt-8">
        {acknowledged ? (
          <ActionLink href={done.href}>{done.label}</ActionLink>
        ) : (
          <ActionLink href={ackHref}>Acknowledge Revision {revision.n}</ActionLink>
        )}
      </ActionBar>
    </div>
  );
}
