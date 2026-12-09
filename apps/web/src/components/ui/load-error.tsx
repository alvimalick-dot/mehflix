import { ButtonLink, EmptyState } from "@/components/ui";

/** Shown when the API could not be reached or returned an error. Never replaced by sample data. */
export function LoadError({
  message,
  retryHref,
  title = "We couldn’t load this page",
  className,
}: {
  message: string;
  /** Link that reloads the page (usually the current path). */
  retryHref?: string;
  title?: string;
  className?: string;
}) {
  return (
    <EmptyState
      tone="error"
      title={title}
      body={message}
      className={className}
      action={
        retryHref ? (
          <ButtonLink href={retryHref} variant="secondary">
            Try again <span aria-hidden>↻</span>
          </ButtonLink>
        ) : undefined
      }
    />
  );
}
