import type { Metadata } from "next";
import Image from "next/image";
import { Display } from "@/components/ui";
import { SignInForm } from "@/components/public/sign-in-form";
import { signOut } from "@/app/actions/auth";
import { getSessionUser } from "@/lib/api/session";
import { homeFor, safeNext } from "@/lib/api/session-constants";

export const metadata: Metadata = { title: "Sign in · MEHFLIX" };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : (sp[k] as string | undefined));
  const next = safeNext(one("next"));
  const user = await getSessionUser();
  const sendingPlan = next?.startsWith("/host/plans/submit");
  return (
    <div className="grid items-start gap-10 md:grid-cols-[minmax(0,590px)_1fr] md:gap-12 lg:gap-16">
      <figure className="relative hidden aspect-[590/756] overflow-hidden bg-ink md:block">
        <Image
          src="/images/concert-lahore.jpg"
          alt="A crowd facing a lit concert stage in Lahore"
          fill
          priority
          sizes="(min-width: 768px) 590px, 0px"
          className="object-cover"
        />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/30 to-ink/10" />
        <figcaption className="absolute inset-x-8 bottom-16 text-white">
          <p className="text-sm font-bold">MEHFLIX / PAKISTAN</p>
          <p className="mt-6 max-w-[10ch] font-display text-[3rem] leading-[1.15] lg:text-[3.5rem]">Good gatherings start here.</p>
        </figcaption>
      </figure>

      <div className="md:pt-6">
        <Display className="text-[2.25rem] leading-tight md:text-[2.75rem]">{sendingPlan ? "Almost there" : "Welcome to MEHFLIX"}</Display>
        <p className="mt-3 mb-8 text-muted">
          {sendingPlan
            ? "Sign in with your mobile number so our team can reach you about your plan. Your plan is saved and will be sent next."
            : "Sign up or log in to plan events or list your business."}
        </p>
        {one("reason") === "role" && (
          <p role="alert" className="mb-6 border-[1.5px] border-ink bg-rev-pink px-4 py-3 text-sm">
            {sendingPlan
              ? "This account is set up for supplying events, so it can’t send an event plan. Log in with your personal mobile number instead."
              : "Your account can’t open that workspace. Log in with a different account to continue."}
          </p>
        )}
        {user && (
          <div className="mb-8 flex flex-wrap items-center gap-3 border border-line bg-white px-4 py-3 text-sm">
            <span>
              Signed in as <strong>{user.displayName}</strong>.
            </span>
            <a href={homeFor(user.roles)} className="font-bold underline">
              Go to your workspace
            </a>
            <form action={signOut} className="ms-auto">
              <button type="submit" className="min-h-11 font-bold hover:underline">
                Sign out
              </button>
            </form>
          </div>
        )}
        <SignInForm next={next} initialMode={one("mode") === "signup" ? "signup" : "login"} />
      </div>
    </div>
  );
}
