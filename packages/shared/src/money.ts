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

export function calcAdvance(totalMinor: number, percent: number): number {
  if (percent < 0 || percent > 100) {
    throw new RangeError("advance percent must be between 0 and 100");
  }
  return Math.round((totalMinor * percent) / 100);
}
