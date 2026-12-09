import Link from "next/link";
import { buttonClass } from "@/components/ui";
import { cn } from "@/lib/cn";
import { ur } from "@/lib/i18n-ur";

/** Body copy: Latin (PKR, digits in dates) in Atkinson, Urdu in Noto Sans Arabic. Headings use Nastaliq. */
export const urBodyFont = { fontFamily: "var(--font-atkinson), var(--font-noto-arabic), system-ui, sans-serif" } as const;

/** Nastaliq heading. Generous line-height so the descenders and kashida stacks never clip. */
export function UrHeading({
  as: Tag = "h2",
  className,
  children,
  id,
}: {
  as?: "h1" | "h2" | "h3" | "p";
  className?: string;
  children: React.ReactNode;
  id?: string;
}) {
  return (
    <Tag id={id} className={cn("font-urdu font-bold leading-[2] text-ink", className)}>
      {children}
    </Tag>
  );
}

function Spark({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={className} fill="currentColor">
      <path d="M12 0c.6 6.4 5.6 11.4 12 12-6.4.6-11.4 5.6-12 12-.6-6.4-5.6-11.4-12-12C6.4 11.4 11.4 6.4 12 0Z" />
    </svg>
  );
}

export function UrduLogo({ inverted, className }: { inverted?: boolean; className?: string }) {
  return (
    <Link
      href="/ur"
      aria-label={ur.homeLabel}
      className={cn(
        "inline-flex items-center gap-2 font-urdu text-[1.3rem] font-bold leading-[2] md:text-[1.6rem]",
        inverted ? "text-white" : "text-ink",
        className,
      )}
    >
      {ur.brand}
      <Spark className="mt-2 h-4 w-4 md:mt-3 md:h-5 md:w-5" />
    </Link>
  );
}

function EnglishLink({ className }: { className?: string }) {
  return (
    <Link href="/" lang="en" dir="ltr" hrefLang="en" className={cn("font-sans text-sm font-bold underline-offset-4 hover:underline", className)}>
      {ur.english}
    </Link>
  );
}

export function UrduHeader() {
  return (
    <header className="border-b-[1.5px] border-ink bg-white md:border-b md:border-line">
      <div className="mx-auto flex min-h-18 max-w-320 items-center gap-6 px-5 md:px-10">
        <UrduLogo />
        <nav aria-label="مرکزی" className="mx-auto hidden items-center gap-8 text-[15px] font-bold md:flex">
          <Link href="/browse/venues" className="hover:underline">
            {ur.nav.categories}
          </Link>
          <Link href="/how-it-works" className="hover:underline">
            {ur.nav.howItWorks}
          </Link>
          <Link href="/partner/onboarding" className="hover:underline">
            {ur.nav.listBusiness}
          </Link>
        </nav>
        <div className="ms-auto flex items-center gap-3 md:ms-0">
          <span className="text-sm font-bold whitespace-nowrap text-gel md:hidden">{ur.city}</span>
          <EnglishLink className="text-ink" />
          <div className="hidden items-center gap-3 md:flex">
            <Link href="/sign-in" className={buttonClass("secondary", "sm", "min-w-24 border border-line")}>
              {ur.nav.login}
            </Link>
            <Link href="/sign-in?mode=signup" className={buttonClass("primary", "sm", "min-w-24")}>
              {ur.nav.signup}
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}

export function UrduFooter() {
  return (
    <footer className="bg-ink text-white">
      <div className="mx-auto max-w-320 px-5 py-8 md:px-10">
        <UrduLogo inverted />
        <nav aria-label="فوٹر" className="mt-2 flex flex-wrap gap-x-6 gap-y-2 text-sm font-bold">
          <Link href="/browse/venues">{ur.footer.categories}</Link>
          <Link href="/how-it-works">{ur.footer.help}</Link>
          <Link href="/how-it-works#contact">{ur.footer.contact}</Link>
          <EnglishLink />
        </nav>
      </div>
    </footer>
  );
}

const tabIcons = {
  home: "M3 11 12 3l9 8v10h-6v-6H9v6H3z",
  events: "M4 5h16v14H4zM4 9h16M4 13h16M4 17h16",
  search: "M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5 20 20",
  messages: "M3 7h18v10H3z",
  profile: "M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16zm0 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8z",
} as const;

/** Mobile bottom tab bar from the Urdu mobile board. */
export function UrduTabBar({ active = "home" }: { active?: keyof typeof tabIcons }) {
  const items: { key: keyof typeof tabIcons; href: string }[] = [
    { key: "home", href: "/ur" },
    { key: "events", href: "/host/events" },
    { key: "search", href: "/search" },
    { key: "messages", href: "/host/messages" },
    { key: "profile", href: "/sign-in" },
  ];
  return (
    <nav aria-label="ٹیبز" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white md:hidden">
      <ul className="grid grid-cols-5">
        {items.map((it) => (
          <li key={it.key}>
            <Link
              href={it.href}
              aria-current={it.key === active ? "page" : undefined}
              className={cn(
                "flex min-h-14 flex-col items-center justify-center text-xs leading-[1.8]",
                it.key === active ? "font-bold text-ink" : "text-muted",
              )}
            >
              <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2}>
                <path d={tabIcons[it.key]} />
              </svg>
              {ur.tabs[it.key]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function UrduShell({
  children,
  tabBar = true,
  mobileBottomPad = "pb-14",
}: {
  children: React.ReactNode;
  /** Show the mobile tab bar (the vendor page uses a sticky action bar instead). */
  tabBar?: boolean;
  /** Space below the footer on mobile so fixed bars never cover it. */
  mobileBottomPad?: string;
}) {
  return (
    <div className={cn("flex min-h-dvh flex-col leading-[1.9] md:pb-0", mobileBottomPad)} style={urBodyFont}>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:inset-s-4 focus:top-4 focus:z-50 focus:bg-white focus:p-3"
      >
        {ur.skip}
      </a>
      <UrduHeader />
      <main id="main" className={"mx-auto w-full max-w-320 flex-1 px-5 py-6 md:px-10 md:py-10"}>
        {children}
      </main>
      <UrduFooter />
      {tabBar && <UrduTabBar />}
    </div>
  );
}
