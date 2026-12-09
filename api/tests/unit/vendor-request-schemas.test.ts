import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { vendorRequestQuerySchema, vendorRequestResponseSchema } from "@mehflix/shared";

describe("vendor request schemas", () => {
  test("defaults request filters to all and validates supported statuses", () => {
    assert.deepEqual(vendorRequestQuerySchema.parse({}), { status: "all" });
    assert.equal(vendorRequestQuerySchema.parse({ status: "confirmed" }).status, "confirmed");
    assert.equal(vendorRequestQuerySchema.safeParse({ status: "completed" }).success, false);
  });

  test("accepts availability responses and rejects invalid or declined prices", () => {
    assert.equal(vendorRequestResponseSchema.safeParse({ available: true, priceMinor: 12500, note: "Crew included" }).success, true);
    assert.equal(vendorRequestResponseSchema.safeParse({ available: false, note: "Unavailable" }).success, true);
    assert.equal(vendorRequestResponseSchema.safeParse({ available: false, priceMinor: 12500 }).success, false);
    assert.equal(vendorRequestResponseSchema.safeParse({ available: true, priceMinor: -1 }).success, false);
  });
});
