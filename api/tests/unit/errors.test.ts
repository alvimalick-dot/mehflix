import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  AppError,
  BadRequestError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  UnprocessableError,
  TooManyRequestsError,
} from "../../src/lib/errors";

describe("HTTP error hierarchy", () => {
  const cases: Array<[string, AppError, number]> = [
    ["BadRequestError", new BadRequestError(), 400],
    ["UnauthorizedError", new UnauthorizedError(), 401],
    ["ForbiddenError", new ForbiddenError(), 403],
    ["NotFoundError", new NotFoundError(), 404],
    ["ConflictError", new ConflictError(), 409],
    ["UnprocessableError", new UnprocessableError(), 422],
    ["TooManyRequestsError", new TooManyRequestsError(), 429],
  ];

  for (const [name, error, status] of cases) {
    test(`${name} carries status ${status}`, () => {
      assert.ok(error instanceof AppError);
      assert.equal(error.statusCode, status);
      assert.equal(error.name, name);
    });
  }

  test("defaults are human readable", () => {
    assert.equal(new BadRequestError().message, "Bad request");
    assert.equal(new NotFoundError().message, "Not found");
  });

  test("custom messages and details pass through", () => {
    const details = { field: "capacity" };
    const error = new ConflictError("slot taken", details);
    assert.equal(error.message, "slot taken");
    assert.deepEqual(error.details, details);
  });
});
