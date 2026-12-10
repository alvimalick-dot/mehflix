import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useLocalSearchParams } from "expo-router";
import * as Crypto from "expo-crypto";
import {
  PLAN_STATUS_LABEL,
  formatPaisa,
  planCancelSchema,
  planPaySchema,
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
    type?: { name: string } | null;
    city?: { name: string } | null;
    guestCount?: number | null;
    sessions: { name: string; startsAt: string; endsAt: string }[];
  };
  items: {
    id: string;
    vendorStatus: string;
    vendor: { businessName: string };
    session?: { name: string } | null;
  }[];
  proposals: {
    id: string;
    status: string;
    totalMinor: string;
    validUntil: string | null;
    lines: { planItemId: string; priceMinor: string }[];
  }[];
  payment: {
    bookingAmountPercent: number;
    bookingAmountMinor: string | null;
    paidMinor: string;
    balanceMinor: string | null;
  };
  messages: { id: string; fromTeam: boolean; body: string }[];
};

type CancellationQuote = { paidMinor: string; refundMinor: string };

function money(minor: string | null | undefined) {
  if (!minor) return "PKR 0";
  return /^-?\d+$/.test(minor) ? formatPaisa(minor) : "PKR —";
}

function parseRupeesToPaisa(value: string): number | null {
  const match = value.trim().match(/^(\d+)(?:\.(\d{1,2}))?$/);
  if (!match) return null;
  const amount = BigInt(match[1]) * 100n + BigInt((match[2] ?? "").padEnd(2, "0"));
  return amount > 0n && amount <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(amount) : null;
}

export default function PlanDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [counter, setCounter] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [paymentKey] = useState(() => Crypto.randomUUID());
  const [paymentAcknowledged, setPaymentAcknowledged] = useState(false);
  const [paymentDisabled, setPaymentDisabled] = useState(false);
  const [cancelQuote, setCancelQuote] = useState<CancellationQuote | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelModalOpen, setCancelModalOpen] = useState(false);

  async function load() {
    if (!id) return;
    setError("");
    try {
      setPlan(await api<Plan>(`/api/plans/${id}`, { auth: true }));
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : "We couldn't load this plan. Pull to try again.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, [id]);

  async function acceptProposal(proposalId: string) {
    setMessage("");
    setBusy(true);
    try {
      await api(`/api/plans/${id}/proposals/${proposalId}/accept`, { method: "POST", auth: true });
      await load();
    } catch (err) {
      setMessage(err instanceof MobileApiError ? err.message : "Could not accept this proposal.");
    } finally {
      setBusy(false);
    }
  }

  async function sendCounter(proposalId: string, totalMinor: string) {
    const parsedAmount = parseRupeesToPaisa(counter);
    if (parsedAmount === null) {
      setMessage("Enter a valid amount in PKR.");
      return;
    }
    const parsedCounter = proposalCounterSchema.safeParse({ amountMinor: parsedAmount });
    if (!parsedCounter.success) {
      setMessage(parsedCounter.error.issues[0]?.message ?? "Enter a valid counter-offer.");
      return;
    }
    const { amountMinor } = parsedCounter.data;
    if (BigInt(amountMinor) >= BigInt(totalMinor)) {
      setMessage("Your counter-offer must be lower than the proposal total.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      await api(`/api/plans/${id}/proposals/${proposalId}/counter`, {
        method: "POST",
        auth: true,
        body: { amountMinor },
      });
      await load();
      setCounter("");
      setMessage("Counter-offer sent.");
    } catch (err) {
      setMessage(err instanceof MobileApiError ? err.message : "Could not send the counter-offer.");
    } finally {
      setBusy(false);
    }
  }

  async function pay() {
    if (!paymentAcknowledged) {
      setMessage("Please confirm you've read the cancellation rules.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const body = planPaySchema.parse({ idempotencyKey: paymentKey });
      await api(`/api/plans/${id}/pay`, {
        method: "POST",
        auth: true,
        body,
      });
      await load();
      setMessage("Test payment completed. No money was charged.");
    } catch (err) {
      if (err instanceof MobileApiError && /disabled|not enabled/i.test(err.message)) {
        setPaymentDisabled(true);
        setMessage("");
      } else {
        setMessage(err instanceof MobileApiError ? err.message : "Could not complete the payment.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function openCancellation() {
    setBusy(true);
    setMessage("");
    try {
      const quote = await api<CancellationQuote>(`/api/plans/${id}/cancellation`, { auth: true });
      setCancelQuote(quote);
      setCancelReason("");
      setCancelModalOpen(true);
    } catch (err) {
      setMessage(err instanceof MobileApiError ? err.message : "Could not check the refund amount. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function cancelPlan() {
    setBusy(true);
    setMessage("");
    try {
      const body = planCancelSchema.parse(cancelReason.trim() ? { reason: cancelReason.trim() } : {});
      await api(`/api/plans/${id}/cancel`, {
        method: "POST",
        auth: true,
        body,
      });
      setCancelModalOpen(false);
      await load();
      setMessage("Plan cancelled.");
    } catch (err) {
      setMessage(err instanceof MobileApiError ? err.message : "Could not cancel this plan.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <View style={styles.center}><ActivityIndicator color={colors.red} /></View>;
  if (error || !plan) return <View style={styles.center}><Text style={styles.error}>{error || "Plan not found."}</Text><Pressable onPress={() => void load()}><Text style={styles.link}>Try again</Text></Pressable></View>;

  const proposal = plan.proposals.find((entry) => entry.status === "sent" || entry.status === "countered") ?? null;

  return (
    <>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <Text style={styles.title}>{plan.event.title}</Text>
        <Text style={styles.status}>{PLAN_STATUS_LABEL[plan.status]}</Text>
        <Text style={styles.meta}>{plan.event.type?.name ?? "Event"} · {plan.event.city?.name ?? "City"} · {plan.event.guestCount ?? "?"} guests</Text>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Vendors</Text>
          {plan.items.map((item) => (
            <View key={item.id} style={styles.item}>
              <Text style={styles.itemName}>{item.vendor.businessName}</Text>
              <Text style={styles.muted}>{item.vendorStatus}</Text>
            </View>
          ))}
        </View>

        {proposal ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Your proposal</Text>
            <Text style={styles.total}>{money(proposal.totalMinor)}</Text>
            {proposal.validUntil ? <Text style={styles.muted}>Valid until {new Date(proposal.validUntil).toLocaleDateString("en-PK", { timeZone: "Asia/Karachi" })}</Text> : null}
            <Pressable disabled={busy} style={[styles.primary, busy && styles.disabled]} onPress={() => void acceptProposal(proposal.id)}><Text style={styles.primaryText}>Accept and book</Text></Pressable>
            <Text style={styles.label}>Ask for a better price (PKR)</Text>
            <TextInput value={counter} onChangeText={setCounter} keyboardType="decimal-pad" style={styles.input} accessibilityLabel="Counter-offer amount in Pakistani rupees" />
            <Pressable disabled={busy} style={[styles.secondary, busy && styles.disabled]} onPress={() => void sendCounter(proposal.id, proposal.totalMinor)}><Text style={styles.secondaryText}>Send counter-offer</Text></Pressable>
          </View>
        ) : null}

        {plan.status === "accepted" || plan.status === "booked" ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Payment</Text>
            <Text style={styles.detail}>Booking amount: {money(plan.payment.bookingAmountMinor)}</Text>
            <Text style={styles.detail}>Paid: {money(plan.payment.paidMinor)}</Text>
            {plan.payment.balanceMinor ? <Text style={styles.detail}>Remaining: {money(plan.payment.balanceMinor)}</Text> : null}
            {plan.status === "accepted" ? paymentDisabled ? (
              <Text style={styles.info}>Online payment is coming soon. Our team will contact you to arrange payment.</Text>
            ) : (
              <>
                <Pressable style={styles.acknowledgement} onPress={() => setPaymentAcknowledged((value) => !value)} accessibilityRole="checkbox" accessibilityState={{ checked: paymentAcknowledged }}>
                  <Text style={styles.check}>{paymentAcknowledged ? "☑" : "☐"}</Text>
                  <Text style={styles.detail}>I’ve read the cancellation rules.</Text>
                </Pressable>
                <Pressable disabled={busy || !paymentAcknowledged} style={[styles.primary, (busy || !paymentAcknowledged) && styles.disabled]} onPress={() => void pay()}><Text style={styles.primaryText}>{busy ? "Please wait…" : "Pay booking amount"}</Text></Pressable>
              </>
            ) : null}
          </View>
        ) : null}

        {!["completed", "cancelled"].includes(plan.status) ? (
          <Pressable disabled={busy} style={[styles.cancel, busy && styles.disabled]} onPress={() => void openCancellation()}><Text style={styles.cancelText}>Cancel plan</Text></Pressable>
        ) : null}

        {message ? <Text style={styles.message} accessibilityLiveRegion="polite">{message}</Text> : null}
      </ScrollView>

      <Modal visible={cancelModalOpen} transparent animationType="fade" onRequestClose={() => setCancelModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.sectionTitle}>Cancel this plan?</Text>
            <Text style={styles.detail}>You get back {money(cancelQuote?.refundMinor)} of {money(cancelQuote?.paidMinor)} paid.</Text>
            <Text style={styles.label}>Reason (optional)</Text>
            <TextInput value={cancelReason} onChangeText={setCancelReason} style={styles.input} maxLength={1000} multiline accessibilityLabel="Optional cancellation reason" />
            <Pressable disabled={busy} style={[styles.cancel, busy && styles.disabled]} onPress={() => void cancelPlan()}><Text style={styles.cancelText}>{busy ? "Please wait…" : "Confirm cancellation"}</Text></Pressable>
            <Pressable disabled={busy} style={styles.secondary} onPress={() => setCancelModalOpen(false)}><Text style={styles.secondaryText}>Keep my plan</Text></Pressable>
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
  status: { marginTop: 6, color: colors.red, fontWeight: "800" },
  meta: { marginTop: 6, color: colors.muted },
  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 16, marginTop: 14 },
  sectionTitle: { color: colors.navy, fontSize: 18, fontWeight: "800", marginBottom: 8 },
  item: { borderTopWidth: 1, borderTopColor: colors.line, paddingVertical: 10 },
  itemName: { color: colors.navy, fontWeight: "700" },
  muted: { color: colors.muted, marginTop: 3 },
  total: { color: colors.red, fontSize: 24, fontWeight: "800", marginBottom: 4 },
  label: { color: colors.navy, fontWeight: "700", marginTop: 14, marginBottom: 6 },
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 12, backgroundColor: colors.paper, color: colors.navy },
  primary: { minHeight: 52, borderRadius: 12, backgroundColor: colors.red, alignItems: "center", justifyContent: "center", marginTop: 14, paddingHorizontal: 12 },
  primaryText: { color: colors.white, fontWeight: "800", fontSize: 16 },
  secondary: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.navy, alignItems: "center", justifyContent: "center", marginTop: 10 },
  secondaryText: { color: colors.navy, fontWeight: "800" },
  detail: { color: colors.navy, marginTop: 5, flexShrink: 1 },
  acknowledgement: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12 },
  check: { color: colors.navy, fontSize: 22 },
  info: { color: colors.muted, marginTop: 12, lineHeight: 21 },
  cancel: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.red, alignItems: "center", justifyContent: "center", marginTop: 14, paddingHorizontal: 12 },
  cancelText: { color: colors.red, fontWeight: "800" },
  message: { color: colors.red, marginTop: 12 },
  error: { color: colors.red, textAlign: "center" },
  link: { color: colors.red, marginTop: 12, fontWeight: "700" },
  disabled: { opacity: 0.55 },
  modalBackdrop: { flex: 1, justifyContent: "center", backgroundColor: "#00000080", padding: 20 },
  modalCard: { backgroundColor: colors.white, borderRadius: 16, padding: 20 },
});
