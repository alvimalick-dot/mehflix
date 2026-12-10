import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";

import { useAuth } from "@/src/auth";
import { api, MobileApiError } from "@/src/api";
import { usePlan } from "@/src/plan";
import { colors } from "@/src/theme";

function uuid() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    const value = char === "x" ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

export default function PlanScreen() {
  const { items, removeItem, clear } = usePlan();
  const { user } = useAuth();
  const [eventType, setEventType] = useState("wedding");
  const [citySlug, setCitySlug] = useState("islamabad");
  const [guests, setGuests] = useState("300");
  const [date, setDate] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");

  async function submit() {
    if (!user) {
      router.push("/sign-in");
      return;
    }
    if (!date || items.length === 0 || !Number.isInteger(Number(guests))) {
      setMessage("Add a date and at least one vendor.");
      return;
    }
    setSubmitting(true);
    setMessage("");
    try {
      const plan = await api<{ id: string }>("/api/plans", {
        method: "POST",
        auth: true,
        body: {
          idempotencyKey: uuid(),
          eventType,
          citySlug,
          guestCount: Number(guests),
          sessions: [{ key: "day-1", name: "Event", date, start: "18:00", end: "23:00" }],
          items: items.map((item) => ({ vendorId: item.vendorId, packageId: item.packageId, sessionKey: "day-1", notes: item.notes })),
        },
      });
      clear();
      router.push(`/plan/${plan.id}`);
    } catch (err) {
      setMessage(err instanceof MobileApiError ? err.message : "Could not send your plan.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>My plan</Text>
      {items.length === 0 ? (
        <Pressable style={styles.emptyCard} onPress={() => router.push("/(tabs)")}>
          <Text style={styles.emptyTitle}>No vendors yet</Text>
          <Text style={styles.emptyText}>Explore vendors and add the ones you want Mehflix to coordinate.</Text>
        </Pressable>
      ) : (
        <View style={styles.card}>
          {items.map((item) => (
            <View key={item.vendorId} style={styles.item}>
              <Text style={styles.itemName}>{item.vendorName}</Text>
              <Pressable onPress={() => removeItem(item.vendorId)}><Text style={styles.remove}>Remove</Text></Pressable>
            </View>
          ))}
        </View>
      )}

      <View style={styles.card}>
        <Text style={styles.label}>Event type</Text>
        <TextInput value={eventType} onChangeText={setEventType} style={styles.input} autoCapitalize="none" />
        <Text style={styles.label}>City</Text>
        <TextInput value={citySlug} onChangeText={setCitySlug} style={styles.input} autoCapitalize="none" />
        <Text style={styles.label}>Guests</Text>
        <TextInput value={guests} onChangeText={setGuests} style={styles.input} keyboardType="number-pad" />
        <Text style={styles.label}>Date (YYYY-MM-DD)</Text>
        <TextInput value={date} onChangeText={setDate} style={styles.input} placeholder="2027-06-18" placeholderTextColor={colors.muted} />
      </View>

      {message ? <Text style={styles.message}>{message}</Text> : null}
      <Pressable disabled={submitting} style={[styles.primary, submitting && styles.disabled]} onPress={() => void submit()}>
        <Text style={styles.primaryText}>{submitting ? "Sending…" : user ? "Send to Mehflix" : "Sign in and send"}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.cream },
  content: { padding: 16, paddingBottom: 40 },
  title: { color: colors.plum, fontSize: 28, fontWeight: "800", marginBottom: 14 },
  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 16, marginBottom: 12 },
  emptyCard: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 20, marginBottom: 12 },
  emptyTitle: { color: colors.ink, fontSize: 18, fontWeight: "800" },
  emptyText: { color: colors.muted, marginTop: 6, lineHeight: 20 },
  item: { minHeight: 44, flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderBottomWidth: 1, borderBottomColor: colors.line },
  itemName: { color: colors.ink, fontWeight: "700", flex: 1 },
  remove: { color: colors.danger, fontWeight: "700", padding: 8 },
  label: { color: colors.ink, fontWeight: "700", marginTop: 8, marginBottom: 6 },
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 12, color: colors.ink, backgroundColor: colors.cream },
  message: { color: colors.danger, marginVertical: 8 },
  primary: { minHeight: 52, borderRadius: 12, backgroundColor: colors.plum, alignItems: "center", justifyContent: "center", marginTop: 4 },
  disabled: { opacity: 0.55 },
  primaryText: { color: colors.white, fontWeight: "800", fontSize: 16 },
});
