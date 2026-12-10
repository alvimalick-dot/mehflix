import { readFileSync } from "node:fs";
import { expect, test, type BrowserContext } from "@playwright/test";

type Session = { token: string; user: Record<string, unknown> };
const tokensFile = process.env.E2E_TOKENS_FILE;
const tokens: { customer: Session; coordinator: Session } | null = tokensFile ? JSON.parse(readFileSync(tokensFile, "utf8")) : null;

const VENUE = process.env.E2E_VENDOR_SLUG ?? "skyline-grand-hall";

async function signIn(ctx: BrowserContext, s: Session, baseURL: string) {
  const url = new URL(baseURL);
  await ctx.addCookies([
    { name: "mf_at", value: s.token, domain: url.hostname, path: "/", httpOnly: true, sameSite: "Lax" },
    { name: "mf_user", value: JSON.stringify(s.user), domain: url.hostname, path: "/", httpOnly: true, sameSite: "Lax" },
  ]);
}

/** A random date 60–300 days out, so repeated runs don't hit the vendor's existing bookings. */
function futureDate() {
  const d = new Date(Date.now() + (60 + Math.floor(Math.random() * 240)) * 86_400_000);
  return d.toISOString().slice(0, 10);
}

test.skip(!tokens, "Set E2E_TOKENS_FILE (see e2e/README.md)");

test("guest builds a plan, sends it, team prices it, customer accepts and pays", async ({ browser, baseURL }) => {
  const base = baseURL!;
  const guest = await browser.newContext();
  const page = await guest.newPage();

  // 1. Landing: start a wedding plan.
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Plan your event. We handle the rest." })).toBeVisible();
  await page.getByLabel("What are you planning?").selectOption("wedding");
  const city = page.getByLabel("City");
  await city.selectOption({ index: 1 });
  const date = futureDate();
  await page.getByLabel("Date").fill(date);
  await page.getByRole("button", { name: "Start planning" }).click();
  await expect(page).toHaveURL(/\/plan\?started=1/);
  await expect(page.getByText("Your plan is started.")).toBeVisible();
  await expect(page.locator('input[name="sessionDate"]').first()).toHaveValue(date);

  // 2. Vendor profile: no contact details; add to plan.
  await page.goto(`/vendors/${VENUE}`);
  await expect(page.getByText(/wa\.me|whatsapp/i)).toHaveCount(0);
  await expect(page.getByText(/Free on|Already booked on/).first()).toBeVisible();
  await page.getByRole("button", { name: "Add to my plan" }).first().click();
  await expect(page.getByText("Added to your plan.").first()).toBeVisible();

  // 3. My plan: set guests, then send → sign-in gate.
  await page.goto("/plan");
  await page.getByLabel("Guests (about)").fill("300");
  await page.getByRole("button", { name: "Save event details" }).click();
  await expect(page.getByText(/Saved|Event details saved/)).toBeVisible();
  await page.reload();
  await page.getByRole("link", { name: "Send to Mehflix" }).click();
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fhost%2Fplans%2Fsubmit/);
  await expect(page.getByRole("heading", { name: "Almost there" })).toBeVisible();

  // 4. Signed in as the customer, confirm and send.
  await signIn(guest, tokens!.customer, base);
  await page.goto("/host/plans/submit");
  await page.getByRole("button", { name: "Yes, send my plan" }).click();
  await expect(page).toHaveURL(/\/host\/plans\/[0-9a-f-]{36}\?sent=1/);
  const planUrl = page.url().split("?")[0]!;
  const planId = planUrl.split("/").pop()!;
  await expect(page.getByText("Your plan is with the Mehflix team.")).toBeVisible();

  // The guest plan was cleared.
  await page.goto("/plan");
  await expect(page.getByText("No vendors yet")).toBeVisible();

  // 5. Team: confirm the vendor with its own price, then propose at or below it.
  const teamCtx = await browser.newContext();
  await signIn(teamCtx, tokens!.coordinator, base);
  const team = await teamCtx.newPage();
  await team.goto(`/team/plans/${planId}`);
  await expect(team.getByText("e2e.customer@mehflix.test")).toBeVisible();
  await team.getByRole("button", { name: "Assign" }).click();
  await expect(team.getByText("Assigned.")).toBeVisible();
  await team.getByLabel("Vendor answer").selectOption("confirmed");
  await team.getByLabel(/Vendor.s own price \(PKR\)/).fill("480000");
  await team.getByRole("button", { name: "Save" }).click();
  await expect(team.getByText("Saved.")).toBeVisible();
  await team.reload();
  await team.getByRole("textbox", { name: /Price for/ }).fill("450000");
  await team.getByRole("button", { name: "Send proposal" }).click();
  await expect(team.getByText("Proposal sent to the customer.")).toBeVisible();

  // 6. Customer: sees per-item price + total, never the vendor's own price or commission; accepts and pays.
  await page.goto(planUrl);
  await expect(page.getByRole("heading", { name: "Your price proposal" })).toBeVisible();
  await expect(page.getByText("PKR 450,000").first()).toBeVisible();
  await expect(page.getByText("PKR 480,000")).toHaveCount(0);
  await expect(page.getByText(/commission/i)).toHaveCount(0);
  await page.getByRole("button", { name: "Accept and book" }).click();
  await expect(page).toHaveURL(/\/pay$/);
  await expect(page.getByText("Test payment: no money is charged.")).toBeVisible();
  await page.getByLabel("I’ve read the cancellation rules.").check();
  await page.getByRole("button", { name: /^Pay PKR/ }).click();
  await expect(page).toHaveURL(/\?paid=1/);
  await expect(page.getByText("Booking amount received.")).toBeVisible();

  // 7. Team names an event manager; the customer sees them.
  await team.reload();
  await team.getByLabel("Team member").last().selectOption({ index: 1 });
  await team.getByRole("button", { name: "Set event manager" }).click();
  await expect(team.getByText(/Event manager set/)).toBeVisible();
  await page.goto(planUrl);
  await expect(page.getByText("Your event manager", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "You’re booked" })).toBeVisible();

  await guest.close();
  await teamCtx.close();
});
