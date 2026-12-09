import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CueDesk } from "@/components/landing/cue-desk";
import { Logo } from "@/components/shell/public";
import { buttonClass } from "@/components/ui";
import { cn } from "@/lib/cn";

export const metadata: Metadata = {
  title: "MEHFLIX · Run the show. Not the chaos.",
  description:
    "The event production workspace. From the first vendor quote to the last cue, give every event a plan your crew can actually follow.",
};

const nav = [
  { label: "Workflow", href: "#workflow" },
  { label: "Features", href: "#features" },
  { label: "FAQ", href: "#faq" },
];

const steps = [
  { title: "Plan the event", body: "Compare vendor quotes and build the run sheet around what you’ve booked." },
  { title: "Call the cues", body: "Check crews in, track cue status, and review what a delay would affect." },
  { title: "Brief the crew", body: "Send the updated details each vendor needs and track acknowledgement." },
];

const tools = [
  {
    img: "/images/toolkit-quotes.jpg",
    alt: "A producer marking up a printed vendor quote at an event venue",
    tone: "bg-rev-blue",
    kicker: "Rev 03 → Rev 04",
    big: "− PKR 8,000",
    foot: "2 terms not stated",
    eyebrow: "01 / Before the doors",
    title: "Compare quotes",
    body: "See what changed between revisions, right down to the line in the original quote.",
  },
  {
    img: "/images/toolkit-showday.jpg",
    alt: "A sound engineer at a lit mixing desk during a concert",
    tone: "bg-rev-yellow",
    kicker: "Next cue / 09:00",
    big: "Sound check",
    foot: "Review schedule impact",
    eyebrow: "02 / On the clock",
    title: "Run show-day",
    body: "See what’s happening now, what’s next, and which cues are at risk. Review delays before updating the run sheet.",
  },
  {
    img: "/images/toolkit-crew.jpg",
    alt: "Two crew members reviewing a call sheet backstage",
    tone: "bg-rev-pink",
    kicker: "Vendor brief / Rev 03",
    big: "Sound & lights",
    foot: "Acknowledge the update",
    eyebrow: "03 / With the crew",
    title: "Send the right brief",
    body: "Give each vendor their own call sheet with arrival instructions, cue times, and an onsite contact.",
  },
];

const people = [
  { title: "Producers", body: "Own the schedule and approve changes." },
  { title: "Venue teams", body: "Coordinate arrival and venue access." },
  { title: "Vendors", body: "Get a brief for your own call times and cues." },
];

const faqs = [
  {
    q: "Can I see what changed in a vendor quote?",
    a: "Yes. Compare revisions side by side, check the source wording, and see which terms are not stated.",
  },
  {
    q: "Does reporting a delay change the run sheet?",
    a: "Not immediately. You review the downstream cues first and choose whether to update the run sheet.",
  },
  {
    q: "What can vendors see in a call sheet?",
    a: "Vendors see their own cues, arrival instructions, and onsite contact, not your internal budgets or notes.",
  },
];

const wrap = "mx-auto max-w-360 px-5 md:px-19";
const eyebrow = "text-xs font-bold tracking-[0.14em] uppercase";
const h2 = "font-display text-[2.6rem] leading-[1.02] md:text-[4.2rem]";

function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn(eyebrow, "tnum", className)}>{children}</p>;
}

export default function LandingPage() {
  return (
    <div id="top" className="bg-paper text-ink">
      <a href="#main" className={cn(buttonClass("ink", "sm"), "sr-only focus:not-sr-only focus:fixed focus:inset-s-4 focus:top-4 focus:z-50")}>
        Skip to content
      </a>

      <header className="border-b border-line">
        <div className={cn(wrap, "flex h-19 items-center gap-6")}>
          <Logo />
          <nav aria-label="Main" className="mx-auto hidden items-center gap-8 text-sm font-bold md:flex">
            {nav.map((n) => (
              <a key={n.href} href={n.href} className="underline-offset-4 hover:underline">
                {n.label}
              </a>
            ))}
          </nav>
          <a href="#demo" className={buttonClass("primary", "md", "ms-auto md:ms-0")}>
            Try the demo
          </a>
        </div>
      </header>

      <main id="main">
        {/* Hero */}
        <section className={cn(wrap, "grid gap-8 pt-10 pb-6 md:pt-17 md:pb-15 lg:grid-cols-[1fr_minmax(0,36.75rem)] lg:gap-x-14")}>
          <div className="lg:col-start-1">
            <p className={cn(eyebrow, "flex items-center gap-2.5")}>
              <span aria-hidden className="h-1 w-3.5 bg-marquee" />
              The event production workspace
            </p>
            <h1 className="mt-6 font-display text-[3.6rem] leading-[0.95] tracking-[-0.04em] md:text-[6.25rem]">
              Run the show.
              <br />
              <span className="text-marquee">Not the chaos.</span>
            </h1>
            <p className="mt-6 max-w-[30rem] text-[1.1rem] leading-relaxed text-muted md:mt-8 md:text-[1.15rem]">
              From the first vendor quote to the last cue, give every event a plan your crew can actually follow.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-6">
              <a href="#workflow" className={buttonClass("primary", "md", "min-h-11 text-base")}>
                Explore workflow
              </a>
              <a href="#demo" className="text-sm font-bold underline-offset-4 hover:underline">
                Try the demo <span aria-hidden>↓</span>
              </a>
            </div>
          </div>

          <div id="demo" className="scroll-mt-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center">
            <div className="lg:rounded-2xl lg:bg-rev-blue lg:p-4.5 lg:pt-3">
              <div className={cn(eyebrow, "mb-2 hidden justify-between text-[0.7rem] tracking-[0.06em] lg:flex")}>
                <span className="tnum">01—03 / Interactive product tour</span>
                <span>Tap a tab below</span>
              </div>
              <CueDesk />
              <div className={cn(eyebrow, "mt-2.5 hidden justify-between text-[0.7rem] tracking-[0.06em] lg:flex")}>
                <span>Mehflix / Run of show</span>
                <span>Sample event</span>
              </div>
            </div>
          </div>

          <div className="relative aspect-[2/1] overflow-hidden rounded-2xl md:aspect-[640/162] lg:col-start-1">
            <Image
              src="/images/landing-stage.jpg"
              alt="An outdoor concert stage lit with amber spotlights at night"
              fill
              priority
              sizes="(min-width: 1024px) 640px, 100vw"
              className="object-cover"
            />
          </div>
        </section>

        {/* Ink strip */}
        <div className="bg-ink text-white">
          <ul className={cn(wrap, eyebrow, "tnum flex h-12.5 items-center justify-between text-[0.7rem] md:text-xs")}>
            <li>01 / Plan<span className="hidden md:inline"> the event</span></li>
            <li aria-hidden className="text-rev-yellow">✦</li>
            <li>02 / Run<span className="hidden md:inline"> show-day</span></li>
            <li aria-hidden className="text-rev-yellow">✦</li>
            <li>03 / Brief<span className="hidden md:inline"> the crew</span></li>
          </ul>
        </div>

        {/* Workflow */}
        <section id="workflow" aria-labelledby="workflow-h" className="scroll-mt-4 bg-white py-12 md:py-20">
          <div className={wrap}>
            <Eyebrow>The workflow / 01</Eyebrow>
            <h2 id="workflow-h" className={cn(h2, "mt-5 max-w-200")}>One plan, from quote to cue.</h2>
            <p className="mt-6 max-w-[39rem] text-muted md:text-[1.15rem] md:leading-relaxed">
              Keep planning, show-day changes, and vendor instructions in the same workflow.
            </p>

            <ol className="mt-8 grid md:mt-9 md:grid-cols-3 md:gap-6">
              {steps.map((s, i) => (
                <li key={s.title} className="border-t border-ink pt-4 pb-6 md:pb-0">
                  <p className="tnum text-xs font-bold text-marquee">0{i + 1}</p>
                  <h3 className="mt-3 font-display text-[1.75rem] leading-none md:text-[2rem]">{s.title}</h3>
                  <p className="mt-4 text-sm leading-relaxed text-muted md:text-[0.95rem]">{s.body}</p>
                </li>
              ))}
            </ol>

            <div aria-hidden className="mt-12 hidden max-w-204 grid-cols-[7rem_13.75rem_15.25rem_12rem] items-center border-b-[1.5px] border-ink px-4 py-3 md:grid">
              <span className="tnum font-bold">08:40</span>
              <span className="font-bold">Load-in</span>
              <span>Stage and truss</span>
              <span className="flex items-center gap-2 rounded-full bg-paper px-3 py-1.5 text-sm font-bold">✓ Booked</span>
            </div>
          </div>
        </section>

        {/* Toolkit */}
        <section id="features" aria-labelledby="features-h" className="scroll-mt-4 py-12 md:py-20">
          <div className={wrap}>
            <Eyebrow>The toolkit / 02</Eyebrow>
            <h2 id="features-h" className={cn(h2, "mt-5")}>Built for the moments that matter.</h2>
            <ul className="mt-8 grid gap-4 md:mt-10 md:grid-cols-3 md:gap-5">
              {tools.map((t) => (
                <li key={t.title} className="rounded-2xl border border-line bg-white p-3.5 pb-6 md:p-4.5 md:pb-7">
                  <div className="relative aspect-[378/194] overflow-hidden rounded-xl">
                    <Image src={t.img} alt={t.alt} fill sizes="(min-width: 768px) 380px, 100vw" className="object-cover" />
                  </div>
                  <div aria-hidden className={cn("mt-3 rounded-lg px-3.5 pt-4 pb-3", t.tone)}>
                    <p className={cn(eyebrow, "tnum text-[0.7rem]")}>{t.kicker}</p>
                    <p className="tnum mt-1.5 border-b border-ink pb-2.5 font-display text-[1.75rem] leading-tight">{t.big}</p>
                    <p className="mt-2.5 text-sm font-bold">{t.foot}</p>
                  </div>
                  <Eyebrow className="mt-4 text-[0.7rem]">{t.eyebrow}</Eyebrow>
                  <h3 className="mt-3 font-display text-[1.75rem] leading-none md:text-[2rem]">{t.title}</h3>
                  <p className="mt-3.5 text-sm leading-relaxed text-muted md:text-[0.95rem]">{t.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Audience */}
        <section aria-labelledby="people-h" className="bg-ink py-12 text-white md:py-20">
          <div className={cn(wrap, "md:grid md:grid-cols-2 md:gap-16")}>
            <div>
              <Eyebrow className="text-rev-yellow">Built backstage / 03</Eyebrow>
              <h2 id="people-h" className={cn(h2, "mt-5")}>For the people behind the show.</h2>
              <p className="mt-5 max-w-[38rem] leading-relaxed text-white/80 md:text-[1.2rem]">
                For producers, venue teams, and crew leads who need to know what changed and who needs to act.
              </p>
            </div>
            <ol className="mt-8 border-b border-white/70 md:mt-2">
              {people.map((p, i) => (
                <li key={p.title} className="grid grid-cols-[1.9rem_1fr] border-t border-white/70 py-4">
                  <span className="tnum text-sm font-bold text-rev-yellow">0{i + 1}</span>
                  <div>
                    <h3 className="font-bold">{p.title}</h3>
                    <p className="mt-1 text-white/85">{p.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" aria-labelledby="faq-h" className="scroll-mt-4 bg-white py-12 md:py-18">
          <div className={cn(wrap, "md:grid md:grid-cols-[26rem_1fr] md:gap-10")}>
            <div>
              <Eyebrow>Good to know / 04</Eyebrow>
              <h2 id="faq-h" className={cn(h2, "mt-5")}>Before showtime.</h2>
            </div>
            <dl className="mt-8 border-b border-line md:mt-2">
              {faqs.map((f) => (
                <div key={f.q} className="border-t border-line py-5 md:py-4.5">
                  <dt className="font-bold">{f.q}</dt>
                  <dd className="mt-2 leading-relaxed text-muted md:mt-1">{f.a}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* CTA */}
        <section aria-labelledby="cta-h" className="bg-rev-yellow py-10 md:py-17">
          <div className={cn(wrap, "md:flex md:items-center md:justify-between md:gap-10")}>
            <div>
            <Eyebrow>Your next cue / 05</Eyebrow>
            <h2 id="cta-h" className={cn(h2, "mt-3")}>See it in action.</h2>
            <p className="mt-3 max-w-[22rem] leading-relaxed md:max-w-none">
              Try the three-scene walkthrough, from run sheet to vendor call sheet.
            </p>
            </div>
            <a href="#demo" className={buttonClass("primary", "md", "mt-5 shrink-0 text-base md:mt-0")}>
              Back to the demo <span aria-hidden>↑</span>
            </a>
          </div>
        </section>
      </main>

      <footer className="bg-ink py-7 text-white md:py-10">
        <div className={cn(wrap, "flex flex-col gap-5 md:flex-row md:items-center md:justify-between")}>
          <Logo inverted />
          <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-bold">
            {nav.map((n) => (
              <a key={n.href} href={n.href} className="underline-offset-4 hover:underline">
                {n.label}
              </a>
            ))}
            <Link href="/marketplace" className="underline-offset-4 hover:underline">
              Find vendors
            </Link>
            <a href="#top" className="underline-offset-4 hover:underline">
              Back to top <span aria-hidden>↑</span>
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
