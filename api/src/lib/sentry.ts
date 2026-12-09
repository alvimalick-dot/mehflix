import * as Sentry from "@sentry/node";
import { env } from "../config/env";
import { logger } from "./logger";

let initialized = false;

export function initSentry(): void {
  if (initialized || !env.SENTRY_DSN) return;
  Sentry.init({
    dsn: env.SENTRY_DSN,
    environment: env.NODE_ENV,
    tracesSampleRate: env.NODE_ENV === "production" ? 0.1 : 0,
  });
  initialized = true;
  logger.info("Sentry error reporting enabled");
}

export function captureException(err: unknown): void {
  if (!initialized) return;
  Sentry.captureException(err);
}
