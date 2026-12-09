import { PartnerTabBar } from "@/components/partner/tab-bar";

/** Adds the phone tab bar under every partner screen without touching the shared layout. */
export default function PartnerTemplate({ children }: { children: React.ReactNode }) {
  return (
    <div className="pb-20 sm:pb-0">
      {children}
      <PartnerTabBar />
    </div>
  );
}
