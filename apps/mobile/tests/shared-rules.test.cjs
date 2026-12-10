const assert = require("node:assert/strict");
const test = require("node:test");
const {
  formatPaisa,
  guestPlanDraftSchema,
  missingForSubmit,
  priceText,
  toSubmitBody,
  vendorAvailabilitySchema,
  vendorRequestResponseSchema,
} = require("@mehflix/shared");

const draft = {
  id: "11111111-1111-4111-8111-111111111111",
  eventType: "wedding",
  citySlug: "islamabad",
  guestCount: 120,
  sessions: [{ key: "day-1", name: "Walima", date: "2027-06-18", start: "18:00", end: "23:00" }],
  items: [{
    vendorId: "22222222-2222-4222-8222-222222222222",
    slug: "skyline",
    packageId: "33333333-3333-4333-8333-333333333333",
    sessionKey: "day-1",
  }],
};

test("formats integer paisa as whole PKR with en-PK grouping", () => {
  assert.equal(formatPaisa("15000000"), "PKR 150,000");
  assert.equal(formatPaisa(15000049), "PKR 150,000");
  assert.equal(formatPaisa(15000050), "PKR 150,001");
  assert.throws(() => formatPaisa("1.5"), /integer number of paisa/);
});

test("applies the public price rule by category slug", () => {
  const display = { mode: "starting_from", from: "15000000", to: null, unit: "per_event" };
  assert.equal(priceText(display, "venues"), "From PKR 150,000 (venue only)");
  assert.equal(priceText(display, "decor"), "Priced by our team");
  assert.equal(
    priceText({ mode: "range", from: "120000", to: "250000", unit: "per_head" }, "catering"),
    "PKR 1,200 – 2,500 per head",
  );
});

test("shares the draft checklist and maps draft id to submit idempotency", () => {
  assert.deepEqual(missingForSubmit({ ...draft, eventType: undefined, items: [] }), [
    "Choose the type of event.",
    "Add at least one vendor.",
  ]);
  assert.equal(guestPlanDraftSchema.safeParse(draft).success, true);
  const body = toSubmitBody(draft);
  assert.equal(body.idempotencyKey, draft.id);
  assert.equal(body.items[0].packageId, draft.items[0].packageId);
  assert.equal("slug" in body.items[0], false);
});

test("rejects duplicate vendors for the same session and enforces item limits", () => {
  const duplicate = { ...draft, items: [...draft.items, { ...draft.items[0] }] };
  assert.equal(guestPlanDraftSchema.safeParse(duplicate).success, false);
  assert.equal(guestPlanDraftSchema.safeParse({ ...draft, items: Array(31).fill(draft.items[0]) }).success, false);
});

test("validates vendor responses and PKT availability blocks with shared schemas", () => {
  assert.equal(vendorRequestResponseSchema.safeParse({ available: true, priceMinor: 125000 }).success, true);
  assert.equal(vendorRequestResponseSchema.safeParse({ available: false, priceMinor: 125000 }).success, false);
  assert.equal(vendorAvailabilitySchema.safeParse({
    kind: "blackout",
    startAt: "2027-06-17T19:00:00.000Z",
    endAt: "2027-06-18T19:00:00.000Z",
    timezone: "Asia/Karachi",
  }).success, true);
});
