import { z } from "zod";

export const ROLES = ["customer", "vendor", "reviewer", "super_admin", "coordinator"] as const;
export type Role = (typeof ROLES)[number];
export const roleSchema = z.enum(ROLES);

export const ACCOUNT_STATUSES = ["active", "suspended", "deleted"] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];
export const accountStatusSchema = z.enum(ACCOUNT_STATUSES);

export const VERIFICATION_STATUSES = [
  "draft",
  "submitted",
  "under_review",
  "approved",
  "rejected",
  "needs_more_info",
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];
export const verificationStatusSchema = z.enum(VERIFICATION_STATUSES);

export const TRUST_TIERS = ["listed", "verified", "trusted"] as const;
export type TrustTier = (typeof TRUST_TIERS)[number];
export const trustTierSchema = z.enum(TRUST_TIERS);

export const BOOKING_STATUSES = [
  "requested",
  "accepted",
  "paid",
  "completed",
  "cancelled",
  "rejected",
  "expired",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];
export const bookingStatusSchema = z.enum(BOOKING_STATUSES);

export const PAYMENT_STATUSES = ["pending", "succeeded", "failed", "refunded"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
export const paymentStatusSchema = z.enum(PAYMENT_STATUSES);

export const PAYMENT_KINDS = ["deposit", "balance", "refund"] as const;
export type PaymentKind = (typeof PAYMENT_KINDS)[number];
export const paymentKindSchema = z.enum(PAYMENT_KINDS);

/**
 * How a package shows its price publicly:
 * - fixed: one price ("PKR 50,000")
 * - starting_from: "From PKR X" (e.g. a venue, place only)
 * - range: "PKR X – Y" per unit (e.g. catering per head)
 * - on_request: no price, "Priced by our team" (e.g. decor)
 * The legacy "quote" mode was migrated to on_request and is not accepted.
 */
export const PRICING_MODES = ["fixed", "starting_from", "range", "on_request"] as const;
export type PricingMode = (typeof PRICING_MODES)[number];
export const pricingModeSchema = z.enum(PRICING_MODES);

export const PRICE_UNITS = ["per_event", "per_head", "per_dish", "per_day"] as const;
export type PriceUnit = (typeof PRICE_UNITS)[number];
export const priceUnitSchema = z.enum(PRICE_UNITS);

export const PLAN_STATUSES = [
  "submitted",
  "in_review",
  "proposal_sent",
  "negotiating",
  "accepted",
  "booked",
  "completed",
  "cancelled",
] as const;
export type PlanStatus = (typeof PLAN_STATUSES)[number];
export const planStatusSchema = z.enum(PLAN_STATUSES);

export const PLAN_ITEM_VENDOR_STATUSES = ["pending", "confirmed", "declined", "replaced"] as const;
export type PlanItemVendorStatus = (typeof PLAN_ITEM_VENDOR_STATUSES)[number];
export const planItemVendorStatusSchema = z.enum(PLAN_ITEM_VENDOR_STATUSES);

export const VENDOR_DOC_KINDS = [
  "id",
  "business_reg",
  "utility_bill",
  "photos",
  "link",
  "other",
] as const;
export type VendorDocKind = (typeof VENDOR_DOC_KINDS)[number];
export const vendorDocKindSchema = z.enum(VENDOR_DOC_KINDS);

export const MEDIA_KINDS = ["gallery", "cover", "video"] as const;
export type MediaKind = (typeof MEDIA_KINDS)[number];
export const mediaKindSchema = z.enum(MEDIA_KINDS);

export const INQUIRY_STATUSES = ["open", "responded", "closed", "expired"] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];
export const inquiryStatusSchema = z.enum(INQUIRY_STATUSES);

export const QUOTE_STATUSES = ["sent", "accepted", "rejected", "expired"] as const;
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];
export const quoteStatusSchema = z.enum(QUOTE_STATUSES);

export const EVENT_STATUSES = ["draft", "planning", "booked", "completed", "cancelled"] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];
export const eventStatusSchema = z.enum(EVENT_STATUSES);

export const FUNCTION_KINDS = ["mehndi", "barat", "walima", "concert", "other"] as const;
export type FunctionKind = (typeof FUNCTION_KINDS)[number];
export const functionKindSchema = z.enum(FUNCTION_KINDS);

export const MODERATION_STATUSES = ["pending", "published", "rejected"] as const;
export type ModerationStatus = (typeof MODERATION_STATUSES)[number];
export const moderationStatusSchema = z.enum(MODERATION_STATUSES);

export const DISPUTE_STATUSES = ["open", "under_review", "resolved", "rejected"] as const;
export type DisputeStatus = (typeof DISPUTE_STATUSES)[number];
export const disputeStatusSchema = z.enum(DISPUTE_STATUSES);

export const AVAILABILITY_KINDS = ["available", "blackout"] as const;
export type AvailabilityKind = (typeof AVAILABILITY_KINDS)[number];
export const availabilityKindSchema = z.enum(AVAILABILITY_KINDS);

export const CATEGORY_FIELD_TYPES = ["text", "number", "boolean", "select", "multiselect"] as const;
export type CategoryFieldType = (typeof CATEGORY_FIELD_TYPES)[number];
export const categoryFieldTypeSchema = z.enum(CATEGORY_FIELD_TYPES);

export const LEDGER_DIRECTIONS = ["debit", "credit"] as const;
export type LedgerDirection = (typeof LEDGER_DIRECTIONS)[number];
export const ledgerDirectionSchema = z.enum(LEDGER_DIRECTIONS);
