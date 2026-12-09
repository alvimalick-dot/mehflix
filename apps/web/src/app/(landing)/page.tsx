import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/shell/public";
import { Display, buttonClass } from "@/components/ui";

export const metadata: Metadata = {
  title: "MEHFLIX · Plan your event. We handle the rest.",
  description: "Tell us about your event. Mehflix finds and books the vendors, and keeps you updated until the day.",
};

export default function LandingPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <header className="mx-auto flex w-full max-w-320 items-center justify-between px-5 py-5 md:px-10">
        <Logo />
        <Link href="/sign-in" className="inline-flex min-h-11 items-center font-bold underline-offset-4 hover:underline">
          Sign in
        </Link>
      </header>
      <main id="main" className="mx-auto flex w-full max-w-320 flex-1 flex-col justify-center px-5 py-16 md:px-10">
        <Display as="h1" className="max-w-3xl text-[2.5rem] md:text-[4rem]">
          Plan your event. We handle the rest.
        </Display>
        <p className="mt-6 max-w-2xl text-lg text-muted">
          Tell us what you’re planning. Mehflix finds the right venues, caterers and crews, collects their quotes and books
          them for you, and keeps you updated until the day.
        </p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/marketplace" className={buttonClass("primary", "md", "min-w-52")}>
            Browse the marketplace
          </Link>
          <Link href="/sign-in" className={buttonClass("secondary", "md", "min-w-40")}>
            Sign in
          </Link>
        </div>
      </main>
    </div>
  );
}
