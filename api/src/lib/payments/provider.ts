import { randomUUID } from "node:crypto";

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

export function getPaymentProvider(name?: string): PaymentProvider {
  const key = name ?? process.env.PAYMENT_PROVIDER ?? "stub";
  const provider = registry[key];
  if (!provider) {
    throw new Error(`Unknown payment provider: ${key}`);
  }
  return provider;
}
