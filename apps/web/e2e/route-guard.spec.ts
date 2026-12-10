import { readFileSync } from "node:fs";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";

type Session = { token: string; user: { id: string; email: string; displayName: string; roles: string[] } };
const tokensFile = process.env.E2E_TOKENS_FILE;
const tokens: { customer: Session; coordinator: Session; expiredToken: string } | null = tokensFile
  ? JSON.parse(readFileSync(tokensFile, "utf8"))
  : null;

test.skip(!tokens, "Set E2E_TOKENS_FILE (see e2e/README.md)");

const protectedPaths = [
  "/host",
  "/host/plans",
  "/partner",
  "/partner/requests",
  "/team/plans",
  "/team/members",
  "/admin",
  "/admin/verification",
];

async function setSession(context: BrowserContext, page: Page, session: Session, userValue?: string) {
  const base = new URL(page.url());
  await context.addCookies([
    { name: "mf_at", value: session.token, domain: base.hostname, path: "/", httpOnly: true, sameSite: "Lax" },
    { name: "mf_user", value: userValue ?? JSON.stringify(session.user), domain: base.hostname, path: "/", httpOnly: true, sameSite: "Lax" },
  ]);
}

async function expectSignIn(page: Page, path: string) {
  await page.goto(path);
  await expect(page).toHaveURL((url) => url.pathname === "/sign-in" && url.searchParams.get("next") === path);
  await expect(page.getByRole("navigation", { name: /workspace|partner|marketplace/i })).toHaveCount(0);
}

test("signed-out visitors are redirected from every protected area and subpath", async ({ page }) => {
  for (const path of protectedPaths) await expectSignIn(page, path);
});

test("API roles override forged mf_user roles, and host shell uses the real API identity", async ({ browser, baseURL }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(baseURL!);
  const customer = tokens!.customer;

  for (const forgedRole of ["vendor", "coordinator", "reviewer", "super_admin"]) {
    const forged = JSON.stringify({ ...customer.user, displayName: "FORGED IDENTITY", roles: [forgedRole] });
    await setSession(context, page, customer, forged);
    for (const path of ["/partner", "/team/plans", "/admin"]) await expectSignIn(page, path);
  }

  await setSession(context, page, customer, JSON.stringify({ ...customer.user, displayName: "FORGED IDENTITY", roles: ["super_admin"] }));
  const hostResponse = await page.goto("/host");
  expect(hostResponse?.headers()["cache-control"] ?? "").toMatch(/private|no-store|no-cache/i);
  await expect(page.getByText(customer.user.displayName, { exact: true }).first()).toBeVisible();
  await expect(page.getByText("FORGED IDENTITY", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Listing & packages" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Team members" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Admin roles" })).toHaveCount(0);
  await context.close();
});

test("malformed display cookie cannot change a valid customer's identity or role", async ({ browser, baseURL }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(baseURL!);
  await setSession(context, page, tokens!.customer, "garbage");
  await page.goto("/host");
  await expect(page.getByText(tokens!.customer.user.displayName, { exact: true }).first()).toBeVisible();
  await expectSignIn(page, "/partner");
  await context.close();
});

test("fake or expired access tokens cannot open protected areas", async ({ browser, baseURL }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(baseURL!);
  for (const token of ["not-a-jwt", tokens!.expiredToken]) {
    await setSession(context, page, tokens!.customer, JSON.stringify({ ...tokens!.customer.user, roles: ["super_admin"] }));
    await context.addCookies([{ name: "mf_at", value: token, domain: new URL(baseURL!).hostname, path: "/", httpOnly: true, sameSite: "Lax" }]);
    for (const path of ["/host", "/partner", "/team/plans", "/admin"]) await expectSignIn(page, path);
  }
  await context.close();
});

test("sign-out and browser Back do not restore workspace content", async ({ browser, baseURL }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(baseURL!);
  await setSession(context, page, tokens!.customer);
  const response = await page.goto("/host");
  expect(response?.headers()["cache-control"] ?? "").toMatch(/private|no-store|no-cache/i);
  await expect(page.getByRole("navigation", { name: "Host workspace" })).toBeVisible();
  await page.locator("summary").click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  await page.goBack();
  // Back either shows the sign-in page or re-runs the guard (sign-in?next=...).
  await expect(page).toHaveURL(/\/sign-in(\?|$)|\/host/);
  await expect(page.getByRole("navigation", { name: "Host workspace" })).toHaveCount(0);
  await context.close();
});

test("customer onboarding is available but does not grant the vendor role", async ({ browser, baseURL }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(baseURL!);
  await setSession(context, page, tokens!.customer);
  await page.goto("/partner/onboarding");
  await expect(page.getByRole("heading", { name: "List your business" })).toBeVisible();
  await expect(page.getByText("This account is a customer account.")).toBeVisible();
  await expectSignIn(page, "/partner");
  await context.close();
});