import { createApp } from "./app";
import { env } from "./config/env";
import { prisma } from "./config/prisma";
import { runExpirySweep } from "./jobs/expiry";
import { initSentry } from "./lib/sentry";

initSentry();

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.log(`Mehflix API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
});

if (env.JOBS_ENABLED) {
  const interval = setInterval(() => {
    runExpirySweep().catch((err: unknown) => console.error("[jobs] expiry sweep failed", err));
  }, env.JOBS_INTERVAL_MINUTES * 60_000);
  interval.unref();
  console.log(`In-process job runner enabled (every ${env.JOBS_INTERVAL_MINUTES}m)`);
}

async function shutdown(signal: string) {
  console.log(`\n${signal} received, shutting down...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
