import { randomUUID } from "node:crypto";
import { UnprocessableError } from "../errors";

export type ChargeStatus = "succeeded" | "failed" | "pending";

export interface ChargeInput {
  /** What is being paid for, e.g. a booking id or `plan_<id>`; becomes part of the provider reference. */
  reference: string;
  amount: bigint;
  currency: string;
  kind: string;
}

export interface ChargeResult {
  provider: string;
  providerRef: string;
  status: ChargeStatus;
  raw?: unknown;
}

export interface PaymentProvider {
  name: string;
  charge(input: ChargeInput): Promise<ChargeResult>;
}

// Deterministic, offline provider used in dev/test and as the default. A real
// gateway (Stripe/Adyen/local PSP) plugs in here behind the same interface.
const stubProvider: PaymentProvider = {
  name: "stub",
  async charge({ reference }) {
    return {
      provider: "stub",
      providerRef: `stub_${reference}_${randomUUID().slice(0, 8)}`,
      status: "succeeded",
    };
  },
};

const registry: Record<string, PaymentProvider> = {
  stub: stubProvider,
};

type PaymentEnv = Partial<Record<"NODE_ENV" | "PAYMENT_PROVIDER" | "ALLOW_TEST_PAYMENTS", string>>;

export const PAYMENTS_UNAVAILABLE_MESSAGE =
  "Online payment is coming soon. Our team will contact you to arrange payment.";

/** What customers can do at checkout. Read at call time so tests and deploys can flip it. */
export function paymentMode(env: PaymentEnv = process.env) {
  const provider = env.PAYMENT_PROVIDER || "stub";
  const isStub = provider === "stub";
  // The stub marks money as paid without charging anyone. In production it is
  // only allowed on a staging site that explicitly opts in.
  const stubAllowed = env.NODE_ENV !== "production" || env.ALLOW_TEST_PAYMENTS === "true";
  return {
    provider,
    onlinePayments: !isStub || stubAllowed,
    testPayments: isStub && stubAllowed,
  };
}

export function getPaymentProvider(name?: string): PaymentProvider {
  const mode = paymentMode();
  const key = name ?? mode.provider;
  if (key === "stub" && !mode.testPayments) {
    throw new UnprocessableError(PAYMENTS_UNAVAILABLE_MESSAGE);
  }
  const provider = registry[key];
  if (!provider) {
    throw new Error(`Unknown payment provider: ${key}`);
  }
  return provider;
}
