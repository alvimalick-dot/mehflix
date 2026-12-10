export type PriceDisplay = {
  mode: "starting_from" | "range" | "on_request" | "fixed";
  from: string | null;
  to: string | null;
  unit: string | null;
};

const PRICED_CATEGORIES = new Set(["venues", "catering"]);
const UNIT_LABEL: Record<string, string> = {
  per_head: "per head",
  per_dish: "per dish",
  per_day: "per day",
  per_event: "per event",
};

function rupees(minor: string | number): number {
  const amount = typeof minor === "string" ? Number(minor) : minor;
  return Number.isFinite(amount) ? Math.round(amount / 100) : 0;
}

/** Only venue and catering category slugs expose a public price. */
export function customerPrice(
  price: PriceDisplay | null | undefined,
  categorySlug: string,
): PriceDisplay | null {
  return price && PRICED_CATEGORIES.has(categorySlug) ? price : null;
}

/** The customer-facing price line for a vendor or package. */
export function priceText(
  price: PriceDisplay | null | undefined,
  categorySlug: string,
): string {
  const visiblePrice = customerPrice(price, categorySlug);
  if (!visiblePrice || visiblePrice.mode === "on_request" || !visiblePrice.from) {
    return "Priced by our team";
  }
  const unit =
    visiblePrice.unit && visiblePrice.unit !== "per_event"
      ? ` ${UNIT_LABEL[visiblePrice.unit] ?? visiblePrice.unit.replace(/_/g, " ")}`
      : "";
  const from = rupees(visiblePrice.from).toLocaleString("en-PK");
  if (visiblePrice.mode === "range" && visiblePrice.to) {
    return `PKR ${from} – ${rupees(visiblePrice.to).toLocaleString("en-PK")}${unit}`;
  }
  return `From PKR ${from}${unit}${categorySlug === "venues" ? " (venue only)" : ""}`;
}
