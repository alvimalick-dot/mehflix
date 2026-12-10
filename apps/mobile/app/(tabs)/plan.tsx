import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { missingForSubmit, toSubmitBody, isoDateSchema } from "@mehflix/shared";

import { useAuth } from "@/src/auth";
import { api, MobileApiError } from "@/src/api";
import { usePlan } from "@/src/plan";
import { colors } from "@/src/theme";

const SESSION_KEY = "event-day-1";

export default function PlanScreen() {
  const { draft, loading: draftLoading, error: draftError, removeItem, updateDraft, clear } = usePlan();
  const { user } = useAuth();
  const [date, setDate] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");

  const missing = useMemo(() => missingForSubmit(draft), [draft]);
  const submitBody = draft ? toSubmitBody(draft) : null;
  const canSubmit = !draftLoading && !draftError && !submitting && missing.length === 0 && submitBody !== null;

  async function submit() {
    if (!draft || !submitBody) return;
    if (!user) {
      router.push("/sign-in");
      return;
    }
    setSubmitting(true);
    setMessage("");
    try {
      const plan = await api<{ id: string }>("/api/plans", {
        method: "POST",
        auth: true,
        body: submitBody,
      });
      await clear();
      router.push(`/plan/${plan.id}`);
    } catch (err) {
      setMessage(err instanceof MobileApiError ? err.message : "We couldn't send your plan. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function changeDate(value: string) {
    setDate(value);
    if (!draft) return;
    if (!value) {
      await updateDraft({ sessions: [] });
      return;
    }
    if (!isoDateSchema.safeParse(value).success) return;
    await updateDraft({
      sessions: [{ key: SESSION_KEY, name: "Event", date: value, start: "18:00", end: "23:00" }],
    });
  }

  if (draftLoading) return <View style={styles.center}><ActivityIndicator color={colors.red} /></View>;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>My plan</Text>
      {draftError ? <Text style={styles.message}>{draftError}</Text> : null}
      {!draft || draft.items.length === 0 ? (
        <Pressable style={styles.emptyCard} onPress={() => router.push("/(tabs)")}>
          <Text style={styles.emptyTitle}>No vendors yet</Text>
          <Text style={styles.emptyText}>Explore vendors and add the ones you want Mehflix to coordinate.</Text>
        </Pressable>
      ) : (
        <View style={styles.card}>
          {draft.items.map((item, index) => (
            <View key={`${item.vendorId}-${item.sessionKey ?? index}`} style={styles.item}>
              <Text style={styles.itemName}>{item.vendorName ?? item.slug}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${item.vendorName ?? item.slug} from the plan`} onPress={() => void removeItem(item.vendorId, item.sessionKey)}>
                <Text style={styles.remove}>Remove</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}

      <View style={styles.card}>
        <Text style={styles.label}>Event type</Text>
        <TextInput value={draft?.eventType ?? ""} onChangeText={(value) => void updateDraft({ eventType: value })} style={styles.input} autoCapitalize="none" accessibilityLabel="Event type" />
        <Text style={styles.label}>City</Text>
        <TextInput value={draft?.citySlug ?? ""} onChangeText={(value) => void updateDraft({ citySlug: value })} style={styles.input} autoCapitalize="none" accessibilityLabel="City" />
        <Text style={styles.label}>Guests</Text>
        <TextInput
          value={draft?.guestCount === undefined ? "" : String(draft.guestCount)}
          onChangeText={(value) => {
            const guestCount = Number(value);
            void updateDraft({ guestCount: Number.isInteger(guestCount) && guestCount > 0 ? guestCount : undefined });
          }}
          style={styles.input}
          keyboardType="number-pad"
          accessibilityLabel="Expected number of guests"
        />
        <Text style={styles.label}>Event date (YYYY-MM-DD)</Text>
        <TextInput value={date || draft?.sessions[0]?.date || ""} onChangeText={(value) => void changeDate(value)} style={styles.input} placeholder="2027-06-18" placeholderTextColor={colors.muted} accessibilityLabel="Event date" />
        <Text style={styles.label}>Plan title (optional)</Text>
        <TextInput value={draft?.title ?? ""} onChangeText={(value) => void updateDraft({ title: value || undefined })} style={styles.input} accessibilityLabel="Plan title" />
        <Text style={styles.label}>Notes (optional)</Text>
        <TextInput value={draft?.notes ?? ""} onChangeText={(value) => void updateDraft({ notes: value || undefined })} style={[styles.input, styles.multiline]} multiline maxLength={600} accessibilityLabel="Notes for the Mehflix team" />
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Before you send</Text>
        {missing.map((item) => <Text key={item} style={styles.checklistItem}>○ {item}</Text>)}
        {missing.length === 0 ? <Text style={styles.ready}>✓ Your plan is ready to send.</Text> : null}
      </View>
      {message ? <Text style={styles.message} accessibilityLiveRegion="polite">{message}</Text> : null}
      <Pressable disabled={!canSubmit} style={[styles.primary, !canSubmit && styles.disabled]} onPress={() => void submit()}>
        <Text style={styles.primaryText}>{submitting ? "Sending…" : user ? "Send to Mehflix" : "Sign in and send"}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 40 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper },
  title: { color: colors.navy, fontSize: 28, fontWeight: "800", marginBottom: 14 },
  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 16, marginBottom: 12 },
  emptyCard: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 20, marginBottom: 12 },
  emptyTitle: { color: colors.navy, fontSize: 18, fontWeight: "800" },
  emptyText: { color: colors.muted, marginTop: 6, lineHeight: 20 },
  item: { minHeight: 52, flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderBottomWidth: 1, borderBottomColor: colors.line },
  itemName: { color: colors.navy, fontWeight: "700", flex: 1 },
  remove: { color: colors.red, fontWeight: "700", padding: 8 },
  label: { color: colors.navy, fontWeight: "700", marginTop: 8, marginBottom: 6 },
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 12, color: colors.navy, backgroundColor: colors.paper },
  multiline: { minHeight: 88, textAlignVertical: "top", paddingTop: 12 },
  message: { color: colors.red, marginVertical: 8 },
  sectionTitle: { color: colors.navy, fontSize: 18, fontWeight: "800", marginBottom: 8 },
  checklistItem: { color: colors.muted, marginTop: 6, lineHeight: 20 },
  ready: { color: colors.success, marginTop: 6, lineHeight: 20, fontWeight: "700" },
  primary: { minHeight: 52, borderRadius: 12, backgroundColor: colors.red, alignItems: "center", justifyContent: "center", marginTop: 4 },
  disabled: { opacity: 0.55 },
  primaryText: { color: colors.white, fontWeight: "800", fontSize: 16 },
});
