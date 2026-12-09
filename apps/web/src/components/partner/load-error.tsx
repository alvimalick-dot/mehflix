import { EmptyState } from "@/components/ui";

export function LoadError({ message }: { message: string }) {
  return <EmptyState title="Couldn’t load this information" body={message} tone="error" />;
}
