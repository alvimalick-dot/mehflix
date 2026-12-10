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
  /** Staging only: lets the stub provider "pay" in production mode. Never set on the live site. */
  ALLOW_TEST_PAYMENTS: z.enum(["true", "false"]).optional(),
  JOBS_ENABLED: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
  JOBS_INTERVAL_MINUTES: z.coerce.number().int().positive().default(15),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment configuration:");
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

export const corsOrigins = env.CORS_ORIGIN.split(",")
  .map((o) => o.trim())
  .filter(Boolean);
