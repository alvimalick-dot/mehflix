import clsx, { type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Merge class names; later Tailwind classes override conflicting earlier ones (e.g. `hidden` beats `inline-flex`). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format integer rupees as "PKR 450,000". (API stores paisa; divide by 100 before calling.) */
export function pkr(amount: number) {
  return `PKR ${Math.round(amount).toLocaleString("en-PK")}`;
}

/** Signed delta, e.g. "− PKR 25,000" / "+ PKR 15,000". */
export function pkrDelta(delta: number) {
  const sign = delta < 0 ? "−" : "+";
  return `${sign} ${pkr(Math.abs(delta))}`;
}
