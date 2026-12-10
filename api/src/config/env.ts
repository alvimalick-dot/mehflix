import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  /** Sign-in/sign-up attempts per IP per 15 minutes. Raise locally for browser QA runs. */
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(10_000).default(20),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  SUPABASE_URL: z.string().url("SUPABASE_URL must be a valid URL"),
  SUPABASE_ANON_KEY: z.string().min(1, "SUPABASE_ANON_KEY is required"),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1, "SUPABASE_SERVICE_ROLE_KEY is required"),
  SUPABASE_JWT_SECRET: z.string().min(16, "SUPABASE_JWT_SECRET must be at least 16 chars"),
  SUPABASE_DOCUMENTS_BUCKET: z.string().default("vendor-documents"),
  SUPABASE_MEDIA_BUCKET: z.string().default("vendor-media"),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  RESEND_API_KEY: z.string().optional(),
  RESEND_FROM: z.string().default("Mehflix <noreply@mehflix.pk>"),
  WHATSAPP_LINK_BASE: z.string().default("https://wa.me"),
  SENTRY_DSN: z.string().optional(),
  PAYMENT_PROVIDER: z.string().default("stub"),
  /** Proxies in front of the API (Railway: 1). Defaults to 1 in production, 0 elsewhere. */
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).optional(),
  /**
   * Shared secret the website sends with the visitor's IP (X-Mehflix-Client-Ip), so rate
   * limits apply per visitor rather than to the website server. Same value as the web's
   * MEHFLIX_PROXY_KEY. Without it, the API ignores that header.
   */
  WEB_PROXY_KEY: z.string().min(32, "WEB_PROXY_KEY must be at least 32 characters").optional(),
  /** Staging only: lets the stub provider "pay" in production mode. Never set on the live site. */
  ALLOW_TEST_PAYMENTS: z.enum(["true", "false"]).optional(),
  JOBS_ENABLED: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
  JOBS_INTERVAL_MINUTES: z.coerce.number().int().positive().default(15),
});

/**
 * In production the browser origins allowed to call the API must be listed exactly:
 * no default, no wildcard, no localhost. Otherwise every website could call it.
 */
export function productionCorsProblem(nodeEnv: string | undefined, rawCorsOrigin: string | undefined): string | null {
  if (nodeEnv !== "production") return null;
  const origins = (rawCorsOrigin ?? "").split(",").map((o) => o.trim()).filter(Boolean);
  if (origins.length === 0) return "CORS_ORIGIN must be set in production (comma-separated website origins).";
  for (const origin of origins) {
    if (origin === "*" || origin.includes("*")) return "CORS_ORIGIN must not contain a wildcard in production.";
    let url: URL;
    try {
      url = new URL(origin);
    } catch {
      return `CORS_ORIGIN entry "${origin}" is not a valid URL.`;
    }
    if (url.protocol !== "https:") return `CORS_ORIGIN entry "${origin}" must use https in production.`;
    if (url.origin !== origin.replace(/\/$/, "")) return `CORS_ORIGIN entry "${origin}" must be an origin only (no path).`;
  }
  return null;
}

const corsProblem = productionCorsProblem(process.env.NODE_ENV, process.env.CORS_ORIGIN);
if (corsProblem) {
  console.error(`Invalid environment configuration: ${corsProblem}`);
  process.exit(1);
}

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment configuration:");
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

export const corsOrigins = env.CORS_ORIGIN.split(",")
  .map((o) => o.trim().replace(/\/$/, ""))
  .filter(Boolean);
