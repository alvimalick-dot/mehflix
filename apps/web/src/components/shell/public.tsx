import Link from "next/link";
import { buttonClass } from "@/components/ui";
import { getSessionUser } from "@/lib/api/session";
import { homeFor } from "@/lib/api/session-constants";
import { cn } from "@/lib/cn";
import { readPlan } from "@/lib/plan-draft";
import { Logo } from "./logo";

export { Logo };

const categories = [
  { label: "Venues", href: "/browse/venues" },
  { label: "Sound & lights", href: "/browse/sound-and-lights" },
  { label: "Stage & decor", href: "/browse/stage-and-decor" },
  { label: "Catering", href: "/browse/catering" },
];

export async function PublicHeader() {
  const [plan, user] = await Promise.all([readPlan(), getSessionUser()]);
  const count = plan?.items.length ?? 0;
  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex h-18 max-w-320 items-center gap-6 px-5 md:px-10">
        <Logo />
        <nav aria-label="Main" className="mx-auto hidden items-center gap-10 text-sm font-bold md:flex">
          <details className="group relative">
            <summary className="flex cursor-pointer list-none items-center gap-1.5 [&::-webkit-details-marker]:hidden">
              Categories <span aria-hidden className="text-xs">⌄</span>
            </summary>
            <ul className="absolute inset-s-0 top-9 z-20 w-56 border-[1.5px] border-ink bg-white py-1 shadow-[4px_4px_0_var(--color-ink)]">
              {categories.map((c) => (
                <li key={c.href}>
                  <Link href={c.href} className="block px-4 py-2.5 hover:bg-paper">
                    {c.label}
                  </Link>
                </li>
              ))}
            </ul>
          </details>
          <Link href="/how-it-works" className="hover:underline">
            How it works
          </Link>
          <Link href="/partner/onboarding" className="hover:underline">
            List your business
          </Link>
        </nav>
        <div className="ms-auto flex items-center gap-3 md:ms-0">
          <Link href="/plan" className={buttonClass("secondary", "sm", "border border-line")}>
            My plan{count > 0 && <span className="ms-1 inline-flex min-w-5 justify-center rounded-full bg-ink px-1.5 text-xs text-white tnum">{count}</span>}
          </Link>
          {user ? (
            <Link href={homeFor(user.roles)} className={buttonClass("primary", "sm")}>
              {user.roles.includes("customer") ? "My plans" : "Workspace"}
            </Link>
          ) : (
            <Link href="/sign-in" className={buttonClass("primary", "sm")}>
              Log in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="bg-ink text-white">
      <div className="mx-auto max-w-320 px-5 py-8 md:px-10">
        <Logo inverted />
        <nav aria-label="Footer" className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-sm font-bold">
          <Link href="/browse/sound-and-lights">Explore categories</Link>
          <Link href="/plan">Plan an event</Link>
          <Link href="/partner/onboarding">List your business</Link>
          <Link href="/how-it-works">How it works</Link>
        </nav>
      </div>
    </footer>
  );
}

export function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:inset-s-4 focus:top-4 focus:z-50 focus:bg-white focus:p-3">
        Skip to content
      </a>
      <PublicHeader />
      <main id="main" className="mx-auto w-full max-w-320 flex-1 px-5 py-8 md:px-10 md:py-10">
        {children}
      </main>
      <PublicFooter />
    </div>
  );
}
