import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useLocalSearchParams } from "expo-router";

import { api, MobileApiError } from "@/src/api";
import { colors } from "@/src/theme";

type Plan = {
  id: string;
  status: string;
  event: { title: string; type?: { name: string } | null; city?: { name: string } | null; guestCount?: number | null; sessions: { name: string; startsAt: string; endsAt: string }[] };
  items: { id: string; vendorStatus: string; vendor: { businessName: string }; session?: { name: string } | null }[];
  proposals: { id: string; status: string; totalMinor: string; validUntil: string | null; lines: { planItemId: string; priceMinor: string }[] }[];
  payment: { bookingAmountPercent: number; bookingAmountMinor: string | null; paidMinor: string; balanceMinor: string | null };
  messages: { id: string; fromTeam: boolean; body: string }[];
};

function rupees(minor: string | null | undefined) {
  if (!minor) return "—";
  return `PKR ${(Number(minor) / 100).toLocaleString("en-PK")}`;
}

function uuid() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    const value = char === "x" ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

export default function PlanDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [counter, setCounter] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    if (!id) return;
    setError("");
    try {
      setPlan(await api<Plan>(`/api/plans/${id}`, { auth: true }));
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : "Could not load this plan.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, [id]);

  async function acceptProposal(proposalId: string) {
    setMessage("");
    try {
      await api(`/api/plans/${id}/proposals/${proposalId}/accept`, { method: "POST", auth: true });
      await load();
    } catch (err) {
      setMessage(err instanceof MobileApiError ? err.message : "Could not accept this proposal.");
    }
  }

  async function sendCounter(proposalId: string) {
    const amount = Number(counter);
    if (!Number.isFinite(amount) || amount <= 0) {
      setMessage("Enter a valid counter-offer.");
      return;
    }
    try {
      await api(`/api/plans/${id}/proposals/${proposalId}/counter`, { method: "POST", auth: true, body: { amountMinor: Math.round(amount * 100) } });
      await load();
      setCounter("");
      setMessage("Counter-offer sent.");
    } catch (err) {
      setMessage(err instanceof MobileApiError ? err.message : "Could not send the counter-offer.");
    }
  }

  async function pay() {
    setMessage("");
    try {
      await api(`/api/plans/${id}/pay`, {
        method: "POST",
        auth: true,
        body: { idempotencyKey: uuid() },
      });
      await load();
      setMessage("Test payment completed. No money was charged.");
    } catch (err) {
      setMessage(err instanceof MobileApiError ? err.message : "Could not complete test payment.");
    }
  }

  async function cancelPlan() {
    setMessage("");
    try {
      await api(`/api/plans/${id}/cancel`, { method: "POST", auth: true, body: {} });
      await load();
      setMessage("Plan cancelled.");
    } catch (err) {
      setMessage(err instanceof MobileApiError ? err.message : "Could not cancel this plan.");
    }
  }

  if (loading) return <View style={styles.center}><ActivityIndicator color={colors.plum} /></View>;
  if (error || !plan) return <View style={styles.center}><Text style={styles.error}>{error || "Plan not found."}</Text></View>;

  const proposal = plan.proposals.find((entry) => entry.status === "sent" || entry.status === "countered") ?? null;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>{plan.event.title}</Text>
      <Text style={styles.status}>{plan.status.replaceAll("_", " ")}</Text>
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
          <Text style={styles.total}>{rupees(proposal.totalMinor)}</Text>
          {proposal.validUntil ? <Text style={styles.muted}>Valid until {new Date(proposal.validUntil).toLocaleDateString("en-PK")}</Text> : null}
          <Pressable style={styles.primary} onPress={() => void acceptProposal(proposal.id)}><Text style={styles.primaryText}>Accept and book</Text></Pressable>
          <Text style={styles.label}>Counter-offer (PKR)</Text>
          <TextInput value={counter} onChangeText={setCounter} keyboardType="decimal-pad" style={styles.input} />
          <Pressable style={styles.secondary} onPress={() => void sendCounter(proposal.id)}><Text style={styles.secondaryText}>Send counter-offer</Text></Pressable>
        </View>
      ) : null}

      {plan.status === "accepted" || plan.status === "booked" ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Payment</Text>
          <Text style={styles.detail}>Booking amount: {rupees(plan.payment.bookingAmountMinor)}</Text>
          <Text style={styles.detail}>Paid: {rupees(plan.payment.paidMinor)}</Text>
          {plan.payment.balanceMinor ? <Text style={styles.detail}>Remaining: {rupees(plan.payment.balanceMinor)}</Text> : null}
          {plan.status === "accepted" ? (
            <Pressable style={styles.primary} onPress={() => void pay()}><Text style={styles.primaryText}>Pay test booking amount</Text></Pressable>
          ) : null}
        </View>
      ) : null}

      {!["completed", "cancelled"].includes(plan.status) ? (
        <Pressable style={styles.cancel} onPress={() => void cancelPlan()}><Text style={styles.cancelText}>Cancel plan</Text></Pressable>
      ) : null}

      {message ? <Text style={styles.message}>{message}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.cream },
  content: { padding: 16, paddingBottom: 40 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.cream, padding: 20 },
  title: { color: colors.plum, fontSize: 28, fontWeight: "800" },
  status: { marginTop: 6, color: colors.coral, fontWeight: "800", textTransform: "capitalize" },
  meta: { marginTop: 6, color: colors.muted },
  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 16, marginTop: 14 },
  sectionTitle: { color: colors.ink, fontSize: 18, fontWeight: "800", marginBottom: 8 },
  item: { borderTopWidth: 1, borderTopColor: colors.line, paddingVertical: 10 },
  itemName: { color: colors.ink, fontWeight: "700" },
  muted: { color: colors.muted, marginTop: 3 },
  total: { color: colors.plum, fontSize: 24, fontWeight: "800", marginBottom: 4 },
  label: { color: colors.ink, fontWeight: "700", marginTop: 14, marginBottom: 6 },
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 12, backgroundColor: colors.cream, color: colors.ink },
  primary: { minHeight: 52, borderRadius: 12, backgroundColor: colors.plum, alignItems: "center", justifyContent: "center", marginTop: 14 },
  primaryText: { color: colors.white, fontWeight: "800", fontSize: 16 },
  secondary: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.plum, alignItems: "center", justifyContent: "center", marginTop: 10 },
  secondaryText: { color: colors.plum, fontWeight: "800" },
  detail: { color: colors.ink, marginTop: 5 },
  cancel: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.danger, alignItems: "center", justifyContent: "center", marginTop: 14 },
  cancelText: { color: colors.danger, fontWeight: "800" },
  message: { color: colors.danger, marginTop: 12 },
  error: { color: colors.danger, textAlign: "center" },
});
