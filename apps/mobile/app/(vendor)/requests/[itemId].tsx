import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useLocalSearchParams } from "expo-router";

import { MobileApiError } from "@/src/api";
import {
  getVendorRequest,
  parsePaisaInput,
  parseVendorResponse,
  paisaInput,
  pktDateTime,
  respondToVendorRequest,
  type VendorRequest,
} from "@/src/vendor";
import { colors } from "@/src/theme";

function message(error: unknown) {
  return error instanceof MobileApiError ? error.message : "We couldn't load this. Pull to try again.";
}

export default function VendorRequestDetailScreen() {
  const { itemId } = useLocalSearchParams<{ itemId: string }>();
  const [request, setRequest] = useState<VendorRequest | null>(null);
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const load = useCallback(async (pull = false) => {
    if (pull) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const result = await getVendorRequest(itemId);
      setRequest(result);
      setPrice((current) => current || paisaInput(result.vendorCostMinor));
    } catch (err) {
      setError(message(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [itemId]);

  useEffect(() => { void load(); }, [load]);

  async function respond(available: boolean) {
    if (!request) return;
    setError("");
    setSuccess("");
    const body: { available: boolean; priceMinor?: number; note?: string } = { available };
    if (available && price.trim()) {
      const amountMinor = parsePaisaInput(price);
      if (amountMinor === undefined) {
        setError("Enter a valid cost in PKR, using up to two decimal places.");
        return;
      }
      body.priceMinor = amountMinor;
    }
    if (note.trim()) body.note = note.trim();
    const parsed = parseVendorResponse(body);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your response and try again.");
      return;
    }
    setBusy(true);
    try {
      const result = await respondToVendorRequest(request.itemId, parsed.data);
      setRequest({
        ...request,
        vendorStatus: result.vendorStatus,
        vendorCostMinor: parsed.data.priceMinor === undefined ? request.vendorCostMinor : String(parsed.data.priceMinor),
      });
      setSuccess("Your response was sent to the Mehflix team.");
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : "We couldn't send this response. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <View style={styles.center}><ActivityIndicator color={colors.red} /></View>;
  if (!request) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error || "This request couldn't be opened."}</Text>
        <Pressable accessibilityRole="button" style={styles.secondary} onPress={() => void load()}><Text style={styles.secondaryText}>Try again</Text></Pressable>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
    >
      <Text style={styles.title}>{request.eventType?.name ?? "Event request"}</Text>
      <View style={styles.card}>
        <Text style={styles.section}>Event details</Text>
        <Text style={styles.body}>Customer: {request.customerFirstName ?? "Customer"}</Text>
        <Text style={styles.body}>Session: {request.session?.name ?? "To be confirmed"}</Text>
        {request.session ? <Text style={styles.body}>{pktDateTime(request.session.startsAt)} – {pktDateTime(request.session.endsAt)}</Text> : null}
        {request.city ? <Text style={styles.body}>City: {request.city}</Text> : null}
        {request.guestCount ? <Text style={styles.body}>Guests: {request.guestCount.toLocaleString("en-PK")}</Text> : null}
        {request.package ? <Text style={styles.body}>Package: {request.package.name}</Text> : null}
        <Text style={styles.status}>Status: {request.vendorStatus}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.section}>Your response to Mehflix</Text>
        {request.vendorCostMinor ? <Text style={styles.body}>Current cost to Mehflix: PKR {paisaDisplay(request.vendorCostMinor)}</Text> : null}
        <Text style={styles.label}>Your cost to Mehflix in PKR (optional)</Text>
        <TextInput
          value={price}
          onChangeText={setPrice}
          style={styles.input}
          keyboardType="decimal-pad"
          accessibilityLabel="Your cost to Mehflix in Pakistani rupees"
          placeholder="For example, 150000"
        />
        <Text style={styles.label}>Note for the Mehflix team (optional)</Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          style={[styles.input, styles.multiline]}
          multiline
          maxLength={1000}
          accessibilityLabel="Optional note for the Mehflix team"
          placeholder="Add availability details or conditions"
        />
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        {success ? <Text style={styles.success}>{success}</Text> : null}
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          style={[styles.primary, busy && styles.disabled]}
          onPress={() => void respond(true)}
        >
          <Text style={styles.primaryText}>{busy ? "Sending…" : "Available"}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          style={[styles.secondary, busy && styles.disabled]}
          onPress={() => void respond(false)}
        >
          <Text style={styles.secondaryText}>Not available</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function paisaDisplay(value: string) {
  const paisa = BigInt(value);
  return `${(paisa / 100n).toLocaleString("en-PK")}${paisa % 100n ? `.${String(paisa % 100n).padStart(2, "0")}` : ""}`;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 36, gap: 14 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper, padding: 24 },
  title: { color: colors.navy, fontSize: 24, fontWeight: "800" },
  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 16, gap: 9 },
  section: { color: colors.navy, fontSize: 18, fontWeight: "800" },
  body: { color: colors.muted, lineHeight: 21 },
  status: { color: colors.red, fontWeight: "700" },
  label: { color: colors.navy, fontWeight: "700", marginTop: 4 },
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.line, borderRadius: 10, backgroundColor: colors.white, paddingHorizontal: 12, color: colors.navy },
  multiline: { minHeight: 88, textAlignVertical: "top", paddingTop: 12 },
  primary: { minHeight: 50, borderRadius: 12, backgroundColor: colors.red, alignItems: "center", justifyContent: "center", marginTop: 4 },
  primaryText: { color: colors.white, fontWeight: "800" },
  secondary: { minHeight: 48, borderWidth: 1, borderColor: colors.navy, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  secondaryText: { color: colors.navy, fontWeight: "800" },
  disabled: { opacity: 0.55 },
  error: { color: colors.red, lineHeight: 21 },
  success: { color: colors.success, fontWeight: "700" },
});
