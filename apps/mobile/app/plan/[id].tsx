import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import * as Crypto from "expo-crypto";
import {
  PLAN_STATUS_LABEL,
  PLAN_STEPS,
  customerBookingReviewSchema,
  formatPaisa,
  planCancelSchema,
  planMessageSchema,
  planPaySchema,
  platformReviewSchema,
  proposalCounterSchema,
  type PlanStatus,
} from "@mehflix/shared";

import { api, MobileApiError } from "@/src/api";
import { colors } from "@/src/theme";

type Plan = {
  id: string;
  status: PlanStatus;
  event: {
    title: string;
    type: { name: string } | null;
    city: { name: string } | null;
    guestCount: number | null;
    sessions: { id: string; name: string; startsAt: string; endsAt: string }[];
    checklist: { id: string; label: string; completedAt: string | null }[];
  };
  items: {
    id: string;
    vendorStatus: string;
    vendor: { id: string; slug: string; businessName: string };
    package: { id: string; name: string } | null;
    session: { name: string; startsAt: string } | null;
    booking: { id: string; status: string } | null;
    notes: string | null;
  }[];
  proposals: {
    id: string;
    status: string;
    totalMinor: string;
    validUntil: string | null;
    lines: { planItemId: string; priceMinor: string; label?: string | null }[];
  }[];
  payment: {
    bookingAmountPercent: number;
    bookingAmountMinor: string | null;
    paidMinor: string;
    refundedMinor: string;
    balanceMinor: string | null;
  };
  messages: { id: string; fromTeam: boolean; author: string; body: string; createdAt: string }[];
  eventManager: { name: string; phone: string | null } | null;
  platformReview: { rating: number; text: string | null } | null;
};

type CancellationQuote = { paidMinor: string; refundMinor: string; refundPercent: number; rule: string };

function money(minor: string | null | undefined) {
  if (!minor) return "PKR 0";
  return /^-?\d+$/.test(minor) ? formatPaisa(minor) : "PKR —";
}

function dateLabel(value: string) {
  return new Date(value).toLocaleString("en-PK", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Karachi",
  });
}

function parseRupeesToPaisa(value: string): number | null {
  const match = value.trim().match(/^(\d+)(?:\.(\d{1,2}))?$/);
  if (!match) return null;
  const amount = BigInt(match[1]) * 100n + BigInt((match[2] ?? "").padEnd(2, "0"));
  return amount > 0n && amount <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(amount) : null;
}

function vendorStatusLabel(status: string) {
  switch (status) {
    case "pending": return "Checking availability";
    case "confirmed": return "Available";
    case "declined": return "Not available";
    case "replaced": return "Alternative suggested";
    default: return "Being arranged";
  }
}

export default function PlanDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [counter, setCounter] = useState("");
  const [teamMessage, setTeamMessage] = useState("");
  const [paymentKey] = useState(() => Crypto.randomUUID());
  const [paymentAcknowledged, setPaymentAcknowledged] = useState(false);
  const [paymentDisabled, setPaymentDisabled] = useState(false);
  const [cancelQuote, setCancelQuote] = useState<CancellationQuote | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [platformRating, setPlatformRating] = useState(0);
  const [platformText, setPlatformText] = useState("");
  const [vendorReview, setVendorReview] = useState<{ bookingId: string; name: string } | null>(null);
  const [vendorRating, setVendorRating] = useState(0);
  const [vendorReviewText, setVendorReviewText] = useState("");
  const [reviewedBookings, setReviewedBookings] = useState<string[]>([]);

  async function load(pull = false) {
    if (!id) return;
    if (pull) setRefreshing(true);
    setError("");
    try {
      setPlan(await api<Plan>(`/api/plans/${id}`, { auth: true }));
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : "We couldn't load this plan. Pull to try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => { void load(); }, [id]);

  async function acceptProposal(proposalId: string) {
    setBusy(true);
    setActionMessage("");
    try {
      await api(`/api/plans/${id}/proposals/${proposalId}/accept`, { method: "POST", auth: true });
      await load();
      setActionMessage("Proposal accepted.");
    } catch (err) {
      setActionMessage(err instanceof MobileApiError ? err.message : "We couldn't accept this proposal. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function sendCounter(proposalId: string, totalMinor: string) {
    const rawAmount = parseRupeesToPaisa(counter);
    if (rawAmount === null) {
      setActionMessage("Enter a valid amount in PKR.");
      return;
    }
    const validated = proposalCounterSchema.safeParse({ amountMinor: rawAmount });
    if (!validated.success) {
      setActionMessage(validated.error.issues[0]?.message ?? "Enter a valid counter-offer.");
      return;
    }
    if (BigInt(validated.data.amountMinor) >= BigInt(totalMinor)) {
      setActionMessage("Your counter-offer must be lower than the proposal total.");
      return;
    }
    setBusy(true);
    setActionMessage("");
    try {
      await api(`/api/plans/${id}/proposals/${proposalId}/counter`, {
        method: "POST",
        auth: true,
        body: validated.data,
      });
      await load();
      setCounter("");
      setActionMessage("Counter-offer sent.");
    } catch (err) {
      setActionMessage(err instanceof MobileApiError ? err.message : "We couldn't send your counter-offer. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function sendMessage() {
    const validated = planMessageSchema.safeParse({ body: teamMessage });
    if (!validated.success) {
      setActionMessage(validated.error.issues[0]?.message ?? "Write a message before sending.");
      return;
    }
    setBusy(true);
    setActionMessage("");
    try {
      await api(`/api/plans/${id}/messages`, { method: "POST", auth: true, body: validated.data });
      setTeamMessage("");
      await load();
    } catch (err) {
      setActionMessage(err instanceof MobileApiError ? err.message : "We couldn't send your message. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function pay() {
    if (!paymentAcknowledged) {
      setActionMessage("Please confirm you've read the cancellation rules.");
      return;
    }
    const validated = planPaySchema.safeParse({ idempotencyKey: paymentKey });
    if (!validated.success) {
      setActionMessage(validated.error.issues[0]?.message ?? "Reload this plan and try again.");
      return;
    }
    setBusy(true);
    setActionMessage("");
    try {
      await api(`/api/plans/${id}/pay`, { method: "POST", auth: true, body: validated.data });
      await load();
      setActionMessage("Test payment completed. No money was charged.");
    } catch (err) {
      if (err instanceof MobileApiError && /disabled|not enabled/i.test(err.message)) {
        setPaymentDisabled(true);
        setActionMessage("");
      } else {
        setActionMessage(err instanceof MobileApiError ? err.message : "We couldn't complete the payment. Try again.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function openCancellation() {
    setBusy(true);
    setActionMessage("");
    try {
      const quote = await api<CancellationQuote>(`/api/plans/${id}/cancellation`, { auth: true });
      setCancelQuote(quote);
      setCancelReason("");
      setCancelModalOpen(true);
    } catch (err) {
      setActionMessage(err instanceof MobileApiError ? err.message : "We couldn't check the refund amount. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function cancelPlan() {
    const validated = planCancelSchema.safeParse(cancelReason.trim() ? { reason: cancelReason.trim() } : {});
    if (!validated.success) {
      setActionMessage(validated.error.issues[0]?.message ?? "Check your cancellation reason.");
      return;
    }
    setBusy(true);
    setActionMessage("");
    try {
      await api(`/api/plans/${id}/cancel`, { method: "POST", auth: true, body: validated.data });
      setCancelModalOpen(false);
      await load();
      setActionMessage("Plan cancelled.");
    } catch (err) {
      setActionMessage(err instanceof MobileApiError ? err.message : "We couldn't cancel this plan. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function submitPlatformReview() {
    const validated = platformReviewSchema.safeParse({ rating: platformRating, text: platformText.trim() || undefined });
    if (!validated.success) {
      setActionMessage(validated.error.issues[0]?.message ?? "Choose a rating from 1 to 5 stars.");
      return;
    }
    setBusy(true);
    setActionMessage("");
    try {
      await api(`/api/plans/${id}/review`, { method: "POST", auth: true, body: validated.data });
      await load();
      setActionMessage("Thank you for your review.");
    } catch (err) {
      setActionMessage(err instanceof MobileApiError ? err.message : "We couldn't submit your review. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function submitVendorReview() {
    if (!vendorReview) return;
    const validated = customerBookingReviewSchema.safeParse({
      bookingId: vendorReview.bookingId,
      rating: vendorRating,
      text: vendorReviewText.trim() || undefined,
    });
    if (!validated.success) {
      setActionMessage(validated.error.issues[0]?.message ?? "Choose a rating from 1 to 5 stars.");
      return;
    }
    setBusy(true);
    setActionMessage("");
    try {
      await api("/api/reviews", { method: "POST", auth: true, body: validated.data });
      setReviewedBookings((current) => [...current, vendorReview.bookingId]);
      setVendorReview(null);
      setVendorRating(0);
      setVendorReviewText("");
      setActionMessage("Thank you for reviewing this vendor.");
    } catch (err) {
      setActionMessage(err instanceof MobileApiError ? err.message : "We couldn't submit this vendor review. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <View style={styles.center}><ActivityIndicator color={colors.red} /></View>;
  if (error || !plan) return <View style={styles.center}><Text style={styles.error}>{error || "Plan not found."}</Text><Pressable onPress={() => void load()}><Text style={styles.link}>Try again</Text></Pressable></View>;

  const currentProposal = plan.proposals.find((proposal) => proposal.status === "sent" || proposal.status === "countered") ?? null;
  const acceptedProposal = plan.proposals.find((proposal) => proposal.status === "accepted") ?? null;
  const priceProposal = currentProposal ?? acceptedProposal;
  const stepIndex = PLAN_STEPS.findIndex((step) => step.status.includes(plan.status));
  const canCancel = !["completed", "cancelled"].includes(plan.status);
  const canMessage = plan.status !== "cancelled";

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
      >
        <Text style={styles.title}>{plan.event.title}</Text>
        <View style={styles.statusBanner}>
          <Text style={styles.statusTitle}>{PLAN_STATUS_LABEL[plan.status]}</Text>
          <Text style={styles.meta}>{plan.event.type?.name ?? "Event"} · {plan.event.city?.name ?? "City"} · {plan.event.guestCount?.toLocaleString("en-PK") ?? "?"} guests</Text>
        </View>

        {plan.status === "cancelled" ? <Text style={styles.cancelledBanner}>This plan has been cancelled.</Text> : (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Your progress</Text>
            {PLAN_STEPS.map((step, index) => {
              const active = step.status.includes(plan.status);
              const complete = stepIndex >= 0 && index < stepIndex;
              return <Text key={step.label} style={[styles.progressItem, active && styles.progressActive, complete && styles.progressComplete]}>{complete ? "✓" : active ? "●" : "○"} {step.label}</Text>;
            })}
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Vendors</Text>
          {plan.items.map((item) => {
            const line = priceProposal?.lines.find((entry) => entry.planItemId === item.id);
            return (
              <View key={item.id} style={styles.item}>
                <Pressable onPress={() => router.push(`/vendor/${item.vendor.slug}`)} accessibilityRole="link">
                  <Text style={styles.itemName}>{item.vendor.businessName}</Text>
                </Pressable>
                <Text style={styles.muted}>
                  {item.package?.name ?? item.vendorStatus.replace(/_/g, " ")}
                  {item.session?.name ? ` · ${item.session.name}` : ""}
                </Text>
                <View style={styles.itemFooter}>
                  <Text style={styles.statusText}>{vendorStatusLabel(item.vendorStatus)}</Text>
                  {line ? <Text style={styles.linePrice}>{money(line.priceMinor)}</Text> : null}
                </View>
                {item.notes ? <Text style={styles.muted}>Your note: {item.notes}</Text> : null}
                {plan.status === "completed" && item.booking?.status === "completed" ? (
                  reviewedBookings.includes(item.booking.id) ? <Text style={styles.reviewed}>Vendor reviewed</Text> : (
                    <Pressable style={styles.reviewLink} onPress={() => {
                      setVendorReview({ bookingId: item.booking!.id, name: item.vendor.businessName });
                      setVendorRating(0);
                      setVendorReviewText("");
                    }}>
                      <Text style={styles.reviewLinkText}>Review {item.vendor.businessName}</Text>
                    </Pressable>
                  )
                ) : null}
              </View>
            );
          })}
          <Text style={styles.hint}>Mehflix is your single contact. Our team speaks to each vendor for you.</Text>
        </View>

        {priceProposal ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>{acceptedProposal ? "Accepted proposal" : "Your proposal"}</Text>
            {priceProposal.lines.map((line) => {
              const item = plan.items.find((candidate) => candidate.id === line.planItemId);
              return (
                <View key={line.planItemId} style={styles.proposalLine}>
                  <Text style={styles.detail}>{line.label ?? item?.vendor.businessName ?? "Plan item"}</Text>
                  <Text style={styles.linePrice}>{money(line.priceMinor)}</Text>
                </View>
              );
            })}
            <Text style={styles.total}>{money(priceProposal.totalMinor)}</Text>
            {priceProposal.validUntil ? <Text style={styles.muted}>Valid until {dateLabel(priceProposal.validUntil)}</Text> : null}
            {currentProposal ? (
              <>
                <Pressable disabled={busy} style={[styles.primary, busy && styles.disabled]} onPress={() => void acceptProposal(currentProposal.id)}>
                  <Text style={styles.primaryText}>{busy ? "Please wait…" : "Accept and book"}</Text>
                </Pressable>
                <Text style={styles.label}>Ask for a better price (PKR)</Text>
                <TextInput value={counter} onChangeText={setCounter} keyboardType="decimal-pad" style={styles.input} accessibilityLabel="Counter-offer amount in Pakistani rupees" />
                <Pressable disabled={busy} style={[styles.secondary, busy && styles.disabled]} onPress={() => void sendCounter(currentProposal.id, currentProposal.totalMinor)}>
                  <Text style={styles.secondaryText}>Send counter-offer</Text>
                </Pressable>
              </>
            ) : null}
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Messages with the Mehflix team</Text>
          {plan.messages.length === 0 ? <Text style={styles.muted}>No messages yet. Ask us anything about your plan.</Text> : plan.messages.map((message) => (
            <View key={message.id} style={[styles.messageBubble, message.fromTeam ? styles.teamBubble : styles.customerBubble]}>
              <Text style={styles.messageAuthor}>{message.fromTeam ? "Mehflix team" : "You"} · {dateLabel(message.createdAt)}</Text>
              <Text style={styles.detail}>{message.body}</Text>
            </View>
          ))}
          {canMessage ? (
            <>
              <TextInput value={teamMessage} onChangeText={setTeamMessage} style={[styles.input, styles.multiline]} maxLength={4000} multiline placeholder="Ask a question or tell us what to change" accessibilityLabel="Message to the Mehflix team" />
              <Pressable disabled={busy} style={[styles.primary, busy && styles.disabled]} onPress={() => void sendMessage()}>
                <Text style={styles.primaryText}>Send message</Text>
              </Pressable>
            </>
          ) : null}
        </View>

        {plan.event.sessions.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Event days</Text>
            {plan.event.sessions.map((session) => (
              <View key={session.id} style={styles.session}>
                <Text style={styles.itemName}>{session.name}</Text>
                <Text style={styles.muted}>{dateLabel(session.startsAt)}–{new Date(session.endsAt).toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Karachi" })}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {plan.payment.bookingAmountMinor !== null || BigInt(plan.payment.paidMinor || "0") > 0n ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Payment</Text>
            <Text style={styles.detail}>Booking amount ({plan.payment.bookingAmountPercent}%): {money(plan.payment.bookingAmountMinor)}</Text>
            <Text style={styles.detail}>Paid: {money(plan.payment.paidMinor)}</Text>
            {plan.payment.refundedMinor !== "0" ? <Text style={styles.detail}>Refunded: {money(plan.payment.refundedMinor)}</Text> : null}
            <Text style={styles.detail}>Remaining: {money(plan.payment.balanceMinor)}</Text>
            {plan.status === "accepted" ? paymentDisabled ? (
              <Text style={styles.info}>Online payment is coming soon. Our team will contact you to arrange payment.</Text>
            ) : (
              <>
                <Pressable style={styles.acknowledgement} onPress={() => setPaymentAcknowledged((value) => !value)} accessibilityRole="checkbox" accessibilityState={{ checked: paymentAcknowledged }}>
                  <Text style={styles.check}>{paymentAcknowledged ? "☑" : "☐"}</Text>
                  <Text style={styles.detail}>I’ve read the cancellation rules.</Text>
                </Pressable>
                <Pressable disabled={busy || !paymentAcknowledged} style={[styles.primary, (busy || !paymentAcknowledged) && styles.disabled]} onPress={() => void pay()}>
                  <Text style={styles.primaryText}>{busy ? "Please wait…" : "Pay booking amount"}</Text>
                </Pressable>
              </>
            ) : null}
          </View>
        ) : null}

        {plan.eventManager ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Your event manager</Text>
            <Text style={styles.itemName}>{plan.eventManager.name}</Text>
            <Text style={styles.muted}>In charge on the day. Call them for anything about your event.</Text>
            {plan.eventManager.phone ? (
              <Pressable style={styles.phoneButton} accessibilityRole="link" accessibilityLabel={`Call event manager ${plan.eventManager.name}`} onPress={() => void Linking.openURL(`tel:${plan.eventManager!.phone}`)}>
                <Text style={styles.phoneText}>{plan.eventManager.phone}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {plan.event.checklist.length > 0 && plan.status !== "cancelled" ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Checklist</Text>
            {plan.event.checklist.map((item) => <Text key={item.id} style={[styles.checklist, item.completedAt && styles.completedChecklist]}>{item.completedAt ? "✓" : "○"} {item.label}</Text>)}
          </View>
        ) : null}

        {plan.status === "completed" ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>How did we do?</Text>
            {plan.platformReview ? (
              <Text style={styles.reviewed}>Thank you for rating Mehflix {plan.platformReview.rating} out of 5.</Text>
            ) : (
              <>
                <Text style={styles.label}>Your rating</Text>
                <View style={styles.stars}>
                  {[1, 2, 3, 4, 5].map((rating) => (
                    <Pressable key={rating} accessibilityRole="button" accessibilityLabel={`${rating} stars`} accessibilityState={{ selected: platformRating === rating }} style={styles.starButton} onPress={() => setPlatformRating(rating)}>
                      <Text style={[styles.star, platformRating >= rating && styles.starSelected]}>★</Text>
                    </Pressable>
                  ))}
                </View>
                <TextInput value={platformText} onChangeText={setPlatformText} style={[styles.input, styles.multiline]} maxLength={2000} multiline placeholder="Tell us about your experience (optional)" accessibilityLabel="Review of Mehflix" />
                <Pressable disabled={busy} style={[styles.primary, busy && styles.disabled]} onPress={() => void submitPlatformReview()}>
                  <Text style={styles.primaryText}>Submit review</Text>
                </Pressable>
              </>
            )}
          </View>
        ) : null}

        {canCancel ? <Pressable disabled={busy} style={[styles.cancel, busy && styles.disabled]} onPress={() => void openCancellation()}><Text style={styles.cancelText}>Cancel plan</Text></Pressable> : null}
        {actionMessage ? <Text style={styles.actionMessage} accessibilityLiveRegion="polite">{actionMessage}</Text> : null}
      </ScrollView>

      <Modal visible={cancelModalOpen} transparent animationType="fade" onRequestClose={() => setCancelModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.sectionTitle}>Cancel this plan?</Text>
            <Text style={styles.detail}>You get back {money(cancelQuote?.refundMinor)} of {money(cancelQuote?.paidMinor)} paid.</Text>
            {cancelQuote?.rule ? <Text style={styles.muted}>{cancelQuote.rule}</Text> : null}
            <Text style={styles.label}>Reason (optional)</Text>
            <TextInput value={cancelReason} onChangeText={setCancelReason} style={[styles.input, styles.multiline]} maxLength={1000} multiline accessibilityLabel="Optional cancellation reason" />
            <Pressable disabled={busy} style={[styles.cancel, busy && styles.disabled]} onPress={() => void cancelPlan()}>
              <Text style={styles.cancelText}>{busy ? "Please wait…" : "Confirm cancellation"}</Text>
            </Pressable>
            <Pressable disabled={busy} style={styles.secondary} onPress={() => setCancelModalOpen(false)}><Text style={styles.secondaryText}>Keep my plan</Text></Pressable>
          </View>
        </View>
      </Modal>

      <Modal visible={vendorReview !== null} transparent animationType="fade" onRequestClose={() => setVendorReview(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.sectionTitle}>Review {vendorReview?.name}</Text>
            <View style={styles.stars}>
              {[1, 2, 3, 4, 5].map((rating) => (
                <Pressable key={rating} accessibilityRole="button" accessibilityLabel={`${rating} stars`} accessibilityState={{ selected: vendorRating === rating }} style={styles.starButton} onPress={() => setVendorRating(rating)}>
                  <Text style={[styles.star, vendorRating >= rating && styles.starSelected]}>★</Text>
                </Pressable>
              ))}
            </View>
            <TextInput value={vendorReviewText} onChangeText={setVendorReviewText} style={[styles.input, styles.multiline]} maxLength={2000} multiline placeholder="Write a review (optional)" accessibilityLabel="Vendor review" />
            <Pressable disabled={busy} style={[styles.primary, busy && styles.disabled]} onPress={() => void submitVendorReview()}><Text style={styles.primaryText}>Submit review</Text></Pressable>
            <Pressable disabled={busy} style={styles.secondary} onPress={() => setVendorReview(null)}><Text style={styles.secondaryText}>Cancel</Text></Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 40 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper, padding: 20 },
  title: { color: colors.navy, fontSize: 28, fontWeight: "800" },
  statusBanner: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 14, padding: 14, marginTop: 10 },
  statusTitle: { color: colors.red, fontWeight: "800", fontSize: 16 },
  meta: { marginTop: 6, color: colors.muted },
  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 16, marginTop: 14 },
  sectionTitle: { color: colors.navy, fontSize: 18, fontWeight: "800", marginBottom: 8 },
  progressItem: { color: colors.muted, marginTop: 7 },
  progressActive: { color: colors.red, fontWeight: "800" },
  progressComplete: { color: colors.success },
  cancelledBanner: { color: colors.red, backgroundColor: colors.white, padding: 14, marginTop: 10, fontWeight: "800" },
  item: { borderTopWidth: 1, borderTopColor: colors.line, paddingVertical: 10 },
  itemName: { color: colors.navy, fontWeight: "800", fontSize: 16 },
  muted: { color: colors.muted, marginTop: 4, lineHeight: 20 },
  itemFooter: { flexDirection: "row", justifyContent: "space-between", marginTop: 6 },
  statusText: { color: colors.muted, fontWeight: "700" },
  linePrice: { color: colors.navy, fontWeight: "800" },
  hint: { color: colors.muted, marginTop: 12, fontSize: 12, lineHeight: 18 },
  proposalLine: { flexDirection: "row", justifyContent: "space-between", gap: 12, borderTopWidth: 1, borderTopColor: colors.line, paddingVertical: 10 },
  detail: { color: colors.navy, marginTop: 5, flexShrink: 1, lineHeight: 20 },
  total: { color: colors.red, fontSize: 24, fontWeight: "800", marginTop: 10 },
  primary: { minHeight: 52, borderRadius: 12, backgroundColor: colors.red, alignItems: "center", justifyContent: "center", marginTop: 14, paddingHorizontal: 12 },
  primaryText: { color: colors.white, fontWeight: "800", fontSize: 16 },
  secondary: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.navy, alignItems: "center", justifyContent: "center", marginTop: 10 },
  secondaryText: { color: colors.navy, fontWeight: "800" },
  label: { color: colors.navy, fontWeight: "700", marginTop: 14, marginBottom: 6 },
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 12, backgroundColor: colors.paper, color: colors.navy, marginTop: 8 },
  multiline: { minHeight: 88, textAlignVertical: "top", paddingTop: 12 },
  messageBubble: { borderRadius: 12, padding: 12, marginTop: 8 },
  teamBubble: { backgroundColor: colors.paper, alignSelf: "flex-start", maxWidth: "90%" },
  customerBubble: { backgroundColor: "#e5f2ec", alignSelf: "flex-end", maxWidth: "90%" },
  messageAuthor: { color: colors.muted, fontWeight: "700", fontSize: 12 },
  session: { borderTopWidth: 1, borderTopColor: colors.line, paddingVertical: 10 },
  acknowledgement: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12 },
  check: { color: colors.navy, fontSize: 22 },
  info: { color: colors.muted, marginTop: 12, lineHeight: 21 },
  phoneButton: { minHeight: 48, justifyContent: "center", alignSelf: "flex-start", paddingHorizontal: 10, marginTop: 8 },
  phoneText: { color: colors.red, fontWeight: "800", textDecorationLine: "underline" },
  checklist: { color: colors.navy, marginTop: 8 },
  completedChecklist: { color: colors.muted, textDecorationLine: "line-through" },
  stars: { flexDirection: "row", gap: 8, marginTop: 4 },
  starButton: { minWidth: 44, minHeight: 44, justifyContent: "center", alignItems: "center" },
  star: { color: colors.line, fontSize: 30 },
  starSelected: { color: colors.red },
  reviewLink: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  reviewLinkText: { color: colors.red, fontWeight: "800", textDecorationLine: "underline" },
  reviewed: { color: colors.success, fontWeight: "700", marginTop: 8 },
  cancel: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.red, alignItems: "center", justifyContent: "center", marginTop: 14, paddingHorizontal: 12 },
  cancelText: { color: colors.red, fontWeight: "800" },
  actionMessage: { color: colors.red, marginTop: 12, lineHeight: 20 },
  error: { color: colors.red, textAlign: "center" },
  link: { color: colors.red, marginTop: 12, fontWeight: "700" },
  disabled: { opacity: 0.55 },
  modalBackdrop: { flex: 1, justifyContent: "center", backgroundColor: "#00000080", padding: 20 },
  modalCard: { backgroundColor: colors.white, borderRadius: 16, padding: 20 },
});
