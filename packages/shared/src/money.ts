import { DEFAULT_CURRENCY } from "./constants";

export const MINOR_UNITS_PER_MAJOR = 100;

export function toMinor(amountMajor: number): number {
  return Math.round(amountMajor * MINOR_UNITS_PER_MAJOR);
}

export function fromMinor(amountMinor: number): number {
  return amountMinor / MINOR_UNITS_PER_MAJOR;
}

export function formatMoney(
  amountMinor: number,
  currency: string = DEFAULT_CURRENCY,
  locale = "en-PK",
): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(fromMinor(amountMinor));
}

/** Format integer paisa as whole PKR with en-PK grouping and no decimals. */
export function formatPaisa(amountMinor: number | string, locale = "en-PK"): string {
  const raw = typeof amountMinor === "number" ? String(amountMinor) : amountMinor;
  if (!/^-?\d+$/.test(raw)) {
    throw new TypeError("amountMinor must be an integer number of paisa");
  }
  const minor = BigInt(raw);
  const negative = minor < 0n;
  const absolute = negative ? -minor : minor;
  const wholeRupees = (absolute + 50n) / 100n;
  const formatted = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(wholeRupees);
  return `PKR ${negative ? "-" : ""}${formatted}`;
}

export function calcAdvance(totalMinor: number, percent: number): number {
  if (percent < 0 || percent > 100) {
    throw new RangeError("advance percent must be between 0 and 100");
  }
  return Math.round((totalMinor * percent) / 100);
}
