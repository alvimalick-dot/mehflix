import { z } from "zod";

export type NotificationKind = "quote" | "booking" | "payment" | "team" | "message" | "event";

export const expoPushTokenSchema = z
  .string()
  .trim()
  .min(20)
  .max(200)
  .regex(/^Expo(?:nent)?PushToken\[[A-Za-z0-9_-]+\]$/);

export const notificationDeviceRegistrationSchema = z.object({
  token: expoPushTokenSchema,
  platform: z.enum(["ios", "android"]),
}).strict();

export const notificationDeviceRemovalSchema = z.object({
  token: expoPushTokenSchema,
}).strict();

export const NOTICE_COPY: Record<string, { kind: NotificationKind; title: string; body?: string }> = {
  "plan.submitted": { kind: "quote", title: "Plan sent to Mehflix", body: "Our team will check each vendor and send you one price" },
  "plan.in_review": { kind: "quote", title: "Our team is on your plan", body: "We are checking with the vendors" },
  "plan.proposal_ready": { kind: "quote", title: "Your price proposal is ready", body: "Review it, ask for a better price or accept" },
  "plan.accepted": { kind: "quote", title: "Proposal accepted", body: "Pay the booking amount to lock your vendors" },
  "plan.booked": { kind: "payment", title: "Booking amount received", body: "Our team is booking your vendors" },
  "plan.event_manager": { kind: "team", title: "Your event manager is set" },
  "plan.message": { kind: "message", title: "New message from the Mehflix team" },
  "plan.completed": { kind: "event", title: "Event complete", body: "Tell us how it went" },
  "event.created": { kind: "event", title: "Event created", body: "Your run sheet is ready to fill" },
  "quote_request.received": { kind: "quote", title: "Quote request sent" },
  "quote.received": { kind: "quote", title: "Quote received", body: "A vendor replied to your request" },
  "booking.requested": { kind: "booking", title: "Booking requested", body: "Waiting for the vendor to accept" },
  "booking.created_from_quote": { kind: "booking", title: "Quote accepted", body: "Booking requested from the quote" },
  "booking.accepted": { kind: "booking", title: "Booking accepted", body: "Pay the protected advance to confirm" },
  "booking.rejected": { kind: "booking", title: "Booking declined", body: "The vendor can’t take this booking" },
  "booking.completed": { kind: "booking", title: "Booking completed", body: "Tell other hosts how it went" },
  "booking.cancelled": { kind: "booking", title: "Booking cancelled" },
  "booking.expired": { kind: "booking", title: "Booking expired" },
  "booking.paid": { kind: "payment", title: "Advance paid" },
  "payment.deposit_succeeded": { kind: "payment", title: "Advance received", body: "Your advance is protected until completion" },
  "payment.refunded": { kind: "payment", title: "Refund issued" },
  "message.received": { kind: "message", title: "New message" },
  "booking.from_mehflix": { kind: "booking", title: "New Mehflix booking", body: "A customer event has been assigned to your listing" },
};

export function noticeCopy(type: string) {
  const known = NOTICE_COPY[type];
  if (known) return known;
  return {
    kind: type.startsWith("payment")
      ? "payment" as const
      : type.startsWith("quote") || type.startsWith("plan")
        ? "quote" as const
        : "booking" as const,
    title: type.replace(/[._]/g, " ") || "Update",
  };
}
