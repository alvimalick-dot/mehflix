import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests against a running web app + API + seeded database.
 * E2E_BASE_URL (default http://localhost:3000) and E2E_TOKENS_FILE (see e2e/README.md) are required.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 90_000,
  fullyParallel: false,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
    ...devices["Desktop Chrome"],
    viewport: { width: 1360, height: 900 },
  },
});
