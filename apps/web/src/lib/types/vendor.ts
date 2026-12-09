/** Public marketplace shapes. Amounts are whole rupees (the API uses paisa — divide by 100). */
import type { Tier } from "@/components/ui";

export type Vendor = {
  slug: string;
  name: string;
  city: string;
  category: string;
  categorySlug: string;
  tier: Tier;
  rating: number;
  reviews: number;
  /** Lowest package price in rupees; 0 when every package is priced on request. */
  from: number;
  /** Category-aware price line: "From PKR 250,000 (venue only)", "PKR 1,200 – 2,500 per head", "Priced by our team". */
  priceText: string;
  image: string;
  capacity?: string;
  responseTime?: string;
  blurb: string;
};
