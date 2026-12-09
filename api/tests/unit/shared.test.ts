import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  BOOKING_TRANSITIONS,
  VERIFICATION_TRANSITIONS,
  canTransition,
  toMinor,
  fromMinor,
  calcAdvance,
  uuidSchema,
  currencySchema,
  paginationSchema,
  emailSchema,
  phoneSchema,
  validateVendorFields,
  type VendorFieldDefinition,
} from "../../../packages/shared/src/index";

describe("booking state machine", () => {
  test("allows the canonical happy path", () => {
    assert.equal(canTransition(BOOKING_TRANSITIONS, "requested", "accepted"), true);
    assert.equal(canTransition(BOOKING_TRANSITIONS, "accepted", "paid"), true);
    assert.equal(canTransition(BOOKING_TRANSITIONS, "paid", "completed"), true);
  });

  test("allows cancellation paths", () => {
    assert.equal(canTransition(BOOKING_TRANSITIONS, "requested", "cancelled"), true);
    assert.equal(canTransition(BOOKING_TRANSITIONS, "accepted", "cancelled"), true);
    assert.equal(canTransition(BOOKING_TRANSITIONS, "paid", "cancelled"), true);
  });

  test("rejects forbidden transitions", () => {
    assert.equal(canTransition(BOOKING_TRANSITIONS, "requested", "paid"), false);
    assert.equal(canTransition(BOOKING_TRANSITIONS, "requested", "completed"), false);
    assert.equal(canTransition(BOOKING_TRANSITIONS, "completed", "paid"), false);
    assert.equal(canTransition(BOOKING_TRANSITIONS, "cancelled", "accepted"), false);
    assert.equal(canTransition(BOOKING_TRANSITIONS, "rejected", "accepted"), false);
    assert.equal(canTransition(BOOKING_TRANSITIONS, "expired", "paid"), false);
  });

  test("terminal states have no outgoing transitions", () => {
    for (const terminal of ["completed", "cancelled", "rejected", "expired"] as const) {
      assert.deepEqual(BOOKING_TRANSITIONS[terminal], []);
    }
  });
});

describe("verification state machine", () => {
  test("allows the review workflow", () => {
    assert.equal(canTransition(VERIFICATION_TRANSITIONS, "draft", "submitted"), true);
    assert.equal(canTransition(VERIFICATION_TRANSITIONS, "submitted", "under_review"), true);
    assert.equal(canTransition(VERIFICATION_TRANSITIONS, "under_review", "approved"), true);
    assert.equal(canTransition(VERIFICATION_TRANSITIONS, "under_review", "rejected"), true);
    assert.equal(canTransition(VERIFICATION_TRANSITIONS, "under_review", "needs_more_info"), true);
  });

  test("allows resubmission after rejection / more info", () => {
    assert.equal(canTransition(VERIFICATION_TRANSITIONS, "rejected", "submitted"), true);
    assert.equal(canTransition(VERIFICATION_TRANSITIONS, "needs_more_info", "submitted"), true);
  });

  test("rejects invalid transitions", () => {
    assert.equal(canTransition(VERIFICATION_TRANSITIONS, "draft", "approved"), false);
    assert.equal(canTransition(VERIFICATION_TRANSITIONS, "approved", "submitted"), false);
    assert.equal(canTransition(VERIFICATION_TRANSITIONS, "submitted", "approved"), false);
  });
});

describe("money helpers", () => {
  test("converts major to minor units", () => {
    assert.equal(toMinor(1234.56), 123456);
    assert.equal(toMinor(0), 0);
    assert.equal(toMinor(0.1 + 0.2), 30);
  });

  test("converts minor back to major", () => {
    assert.equal(fromMinor(123456), 1234.56);
    assert.equal(fromMinor(0), 0);
  });

  test("round-trips cleanly", () => {
    for (const value of [0, 1, 99.99, 1234.56, 100000]) {
      assert.equal(fromMinor(toMinor(value)), value);
    }
  });

  test("calculates configurable advance", () => {
    assert.equal(calcAdvance(100000, 20), 20000);
    assert.equal(calcAdvance(100000, 0), 0);
    assert.equal(calcAdvance(100000, 100), 100000);
    assert.equal(calcAdvance(333, 10), 33);
  });

  test("rejects out-of-range advance percent", () => {
    assert.throws(() => calcAdvance(1000, -1), RangeError);
    assert.throws(() => calcAdvance(1000, 101), RangeError);
  });
});

describe("shared schemas", () => {
  test("uuidSchema accepts UUIDs and rejects junk", () => {
    assert.equal(uuidSchema.safeParse("123e4567-e89b-12d3-a456-426614174000").success, true);
    assert.equal(uuidSchema.safeParse("not-a-uuid").success, false);
  });

  test("currencySchema enforces ISO 4217 uppercase", () => {
    assert.equal(currencySchema.safeParse("PKR").success, true);
    assert.equal(currencySchema.safeParse("pkr").success, false);
    assert.equal(currencySchema.safeParse("PK").success, false);
  });

  test("paginationSchema applies defaults and caps page size", () => {
    const defaults = paginationSchema.parse({});
    assert.equal(defaults.page, 1);
    assert.equal(defaults.pageSize, 20);

    const coerced = paginationSchema.parse({ page: "2", pageSize: "50" });
    assert.equal(coerced.page, 2);
    assert.equal(coerced.pageSize, 50);

    assert.equal(paginationSchema.safeParse({ pageSize: 5000 }).success, false);
  });

  test("emailSchema normalizes casing", () => {
    assert.equal(emailSchema.parse("  Foo@Bar.COM "), "foo@bar.com");
    assert.equal(emailSchema.safeParse("not-an-email").success, false);
  });

  test("phoneSchema accepts E.164-ish numbers", () => {
    assert.equal(phoneSchema.safeParse("+923001234567").success, true);
    assert.equal(phoneSchema.safeParse("03001234567").success, true);
    assert.equal(phoneSchema.safeParse("abc").success, false);
  });
});

describe("data-driven vendor fields", () => {
  const definitions: VendorFieldDefinition[] = [
    { key: "capacity", label: "Capacity", dataType: "number", isRequired: true, options: null, validation: { min: 1, max: 1000 } },
    { key: "name", label: "Name", dataType: "text", isRequired: false, options: null, validation: { maxLength: 40 } },
    { key: "has_stage", label: "Has stage", dataType: "boolean", isRequired: false, options: null, validation: null },
    { key: "parking", label: "Parking", dataType: "select", isRequired: false, options: [{ value: "yes" }, { value: "no" }], validation: null },
    { key: "amenities", label: "Amenities", dataType: "multiselect", isRequired: false, options: ["wifi", "ac", "generator"], validation: null },
  ];

  test("normalizes valid input", () => {
    const result = validateVendorFields(definitions, {
      capacity: 300,
      name: "  Grand Hall  ",
      has_stage: true,
      parking: "yes",
      amenities: ["wifi", "wifi", "ac"],
    });
    assert.equal(result.success, true);
    if (result.success) {
      assert.equal(result.fields.capacity, 300);
      assert.equal(result.fields.name, "Grand Hall");
      assert.equal(result.fields.has_stage, true);
      assert.deepEqual(result.fields.amenities, ["wifi", "ac"]);
    }
  });

  test("reports unknown fields", () => {
    const result = validateVendorFields(definitions, { capacity: 10, bogus: 1 });
    assert.equal(result.success, false);
    if (!result.success) assert.ok(result.errors.some((e) => e.includes("Unknown")));
  });

  test("enforces required fields", () => {
    const result = validateVendorFields(definitions, {});
    assert.equal(result.success, false);
    if (!result.success) assert.ok(result.errors.some((e) => e.includes("Capacity")));
  });

  test("enforces numeric range and types", () => {
    const tooBig = validateVendorFields(definitions, { capacity: 5000 });
    assert.equal(tooBig.success, false);
    const wrongType = validateVendorFields(definitions, { capacity: "lots" });
    assert.equal(wrongType.success, false);
  });

  test("enforces select and multiselect options", () => {
    assert.equal(validateVendorFields(definitions, { capacity: 10, parking: "maybe" }).success, false);
    assert.equal(validateVendorFields(definitions, { capacity: 10, amenities: ["wifi", "pool"] }).success, false);
  });
});
