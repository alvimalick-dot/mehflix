"use client";

import { Button } from "@/components/ui";

export function PrintButton({ className }: { className?: string }) {
  return (
    <Button type="button" size="lg" className={className} onClick={() => window.print()}>
      Print
    </Button>
  );
}
