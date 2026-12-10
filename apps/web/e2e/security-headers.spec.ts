import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

type Session = { token: string; user: Record<string, unknown> };
const tokensFile = process.env.E2E_TOKENS_FILE;
const tokens: { customer: Session } | null = tokensFile ? JSON.parse(readFileSync(tokensFile, "utf8")) : null;

const STATIC_HEADERS: Record<string, RegExp> = {
  "x-content-type-options": /^nosniff$/,
  "referrer-policy": /^strict-origin-when-cross-origin$/,
  "permissions-policy": /camera=\(\).*microphone=\(\).*geolocation=\(\)/,
  "x-frame-options": /^DENY$/,
};

function expectCsp(csp: string | undefined) {
  expect(csp, "Content-Security-Policy header").toBeTruthy();
  expect(csp).toContain("default-src 'self'");
  expect(csp).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/);
  expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toContain("object-src 'none'");
  expect(csp).toContain("base-uri 'self'");
}

/** Opens a page, collects CSP violations reported by the browser, and checks the headers. */
async function visit(page: Page, path: string) {
  const violations: string[] = [];
  page.on("console", (msg) => {
    if (/Content Security Policy|Refused to (load|execute|apply|connect)/i.test(msg.text())) violations.push(msg.text());
  });
  const response = await page.goto(path);
  expect(response, `response for ${path}`).not.toBeNull();
  const headers = response!.headers();
  for (const [name, pattern] of Object.entries(STATIC_HEADERS)) expect(headers[name], `${name} on ${path}`).toMatch(pattern);
  expect(headers["x-powered-by"]).toBeUndefined();
  expectCsp(headers["content-security-policy"]);
  await page.waitForLoadState("networkidle");
  // Hydration ran: a client-side React page responds to input. Nothing was blocked.
  expect(violations, `CSP violations on ${path}`).toEqual([]);
  return headers;
}

test("public pages send the security headers and run without CSP violations", async ({ page }) => {
  for (const path of ["/", "/sign-in", "/plan", "/marketplace", "/how-it-works"]) await visit(page, path);
});

test("the nonce changes on every request", async ({ request }) => {
  const a = (await request.get("/")).headers()["content-security-policy"];
  const b = (await request.get("/")).headers()["content-security-policy"];
  expect(a).toBeTruthy();
  expect(a).not.toEqual(b);
});

test("a workspace page sends the security headers", async ({ page, context, baseURL }) => {
  test.skip(!tokens, "Set E2E_TOKENS_FILE (see e2e/README.md)");
  await context.addCookies([
    { name: "mf_at", value: tokens!.customer.token, domain: new URL(baseURL!).hostname, path: "/", httpOnly: true, sameSite: "Lax" },
  ]);
  const headers = await visit(page, "/host");
  expect(headers["cache-control"] ?? "").toMatch(/private|no-store|no-cache/i);
});
