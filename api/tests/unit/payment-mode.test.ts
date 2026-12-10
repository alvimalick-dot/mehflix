import { afterEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { AppError } from "../../src/lib/errors";
import { getPaymentProvider, paymentMode, PAYMENTS_UNAVAILABLE_MESSAGE } from "../../src/lib/payments/provider";

const KEYS = ["NODE_ENV", "PAYMENT_PROVIDER", "ALLOW_TEST_PAYMENTS"] as const;
const saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));

function setEnv(values: Partial<Record<(typeof KEYS)[number], string>>) {
  for (const k of KEYS) {
    if (values[k] === undefined) delete process.env[k];
    else process.env[k] = values[k];
  }
}

describe("payment mode (test payments are off in production)", () => {
  afterEach(() => setEnv(saved as Record<string, string>));

  test("development with the stub: test payments on", () => {
    assert.deepEqual(paymentMode({ NODE_ENV: "development" }), { provider: "stub", onlinePayments: true, testPayments: true });
  });

  test("production with the stub: no online payments", () => {
    assert.deepEqual(paymentMode({ NODE_ENV: "production", PAYMENT_PROVIDER: "stub" }), {
      provider: "stub",
      onlinePayments: false,
      testPayments: false,
    });
    // Anything other than exactly "true" keeps it off.
    assert.equal(paymentMode({ NODE_ENV: "production", ALLOW_TEST_PAYMENTS: "1" }).onlinePayments, false);
    assert.equal(paymentMode({ NODE_ENV: "production", ALLOW_TEST_PAYMENTS: "TRUE" }).onlinePayments, false);
  });

  test("production staging opt-in: test payments on", () => {
    assert.deepEqual(paymentMode({ NODE_ENV: "production", ALLOW_TEST_PAYMENTS: "true" }), {
      provider: "stub",
      onlinePayments: true,
      testPayments: true,
    });
  });

  test("production with a real provider: online payments, not test", () => {
    assert.deepEqual(paymentMode({ NODE_ENV: "production", PAYMENT_PROVIDER: "jazzcash" }), {
      provider: "jazzcash",
      onlinePayments: true,
      testPayments: false,
    });
  });

  test("getPaymentProvider refuses the stub in production with a 422", () => {
    setEnv({ NODE_ENV: "production", PAYMENT_PROVIDER: "stub" });
    assert.throws(
      () => getPaymentProvider(),
      (err: unknown) => err instanceof AppError && err.statusCode === 422 && err.message === PAYMENTS_UNAVAILABLE_MESSAGE,
    );
    assert.throws(() => getPaymentProvider("stub"), AppError);
  });

  test("getPaymentProvider allows the stub in development and on opted-in staging", () => {
    setEnv({ NODE_ENV: "development" });
    assert.equal(getPaymentProvider().name, "stub");
    setEnv({ NODE_ENV: "production", ALLOW_TEST_PAYMENTS: "true" });
    assert.equal(getPaymentProvider().name, "stub");
  });
});
