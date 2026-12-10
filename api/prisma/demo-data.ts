/**
 * Demo data created by prisma/seed.ts. These accounts have no password: with Supabase
 * "Confirm email" off, the first person to sign up with one of these emails takes the
 * account over, roles included. So they must never exist on the live site.
 */
export const DEMO_ACCOUNT_EMAILS = [
  "admin@mehflix.pk",
  "reviewer@mehflix.pk",
  "coordinator@mehflix.pk",
  "customer@mehflix.pk",
  "member@mehflix.pk",
  "owner.venue@mehflix.pk",
  "owner.sound@mehflix.pk",
  "owner.decor@mehflix.pk",
  "owner.catering@mehflix.pk",
  "owner.venue2@mehflix.pk",
  "owner.sound2@mehflix.pk",
  "owner.decor2@mehflix.pk",
  "owner.catering2@mehflix.pk",
] as const;

export const DEMO_VENDOR_SLUGS = [
  "skyline-grand-hall",
  "pulse-sound-lights",
  "royal-stage-decor",
  "spice-route-catering",
  "margalla-marquee",
  "echo-audio-works",
  "gul-mehndi-decor",
  "dastarkhwan-caterers",
] as const;

export const DEMO_COMPANY_SLUGS = ["demo-events-co"] as const;

/** Demo data is for local and staging databases. In production it needs SEED_DEMO=true. */
export function demoSeedAllowed(env: Partial<Record<"NODE_ENV" | "SEED_DEMO", string>> = process.env): boolean {
  return env.NODE_ENV !== "production" || env.SEED_DEMO === "true";
}
