import { useEffect, useMemo, useState } from "react";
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
import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { router, useLocalSearchParams } from "expo-router";
import { formatPaisa, missingForSubmit, planSessionSchema, toSubmitBody, type PlanSession } from "@mehflix/shared";

import { ChoiceModal, type ChoiceOption } from "@/components/ChoiceModal";
import { useAuth } from "@/src/auth";
import { api, MobileApiError } from "@/src/api";
import { getCities, getEventTypes, type City, type EventType } from "@/src/marketplace";
import { usePlan } from "@/src/plan";
import { colors } from "@/src/theme";

type Picker = "eventType" | "city" | null;
type DateTarget = "first" | string | null;

function todayPkt() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  return `${parts.find((part) => part.type === "year")?.value}-${parts.find((part) => part.type === "month")?.value}-${parts.find((part) => part.type === "day")?.value}`;
}

function localDate(isoDate: string) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}

function selectedDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function dateAfter(isoDate: string, days: number) {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

function rupeesToPaisa(value: string): number | undefined {
  if (!value.trim()) return undefined;
  const match = value.trim().match(/^(\d+)(?:\.(\d{1,2}))?$/);
  if (!match) return undefined;
  const amount = BigInt(match[1]) * 100n + BigInt((match[2] ?? "").padEnd(2, "0"));
  return amount <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(amount) : undefined;
}

function paisaToInput(value: number | undefined) {
  if (value === undefined) return "";
  const minor = BigInt(value);
  const rupees = minor / 100n;
  const paisa = String(minor % 100n).padStart(2, "0").replace(/0+$/, "");
  return paisa ? `${rupees}.${paisa}` : String(rupees);
}

function sessionTemplates(eventType: EventType | undefined) {
  return eventType?.defaultSessions.length
    ? eventType.defaultSessions.slice(0, 10)
    : [{ name: "Main event", start: "18:00", end: "23:00" }];
}

function sessionsFromDate(eventType: EventType | undefined, date: string): PlanSession[] {
  return sessionTemplates(eventType).map((template, index) => ({
    key: `day-${index + 1}`,
    name: template.name,
    date: dateAfter(date, index),
    start: template.start,
    end: template.end,
  }));
}

export default function PlanScreen() {
  const { draft, loading: draftLoading, error: draftError, removeItem, updateDraft, clear } = usePlan();
  const { user } = useAuth();
  const { confirm } = useLocalSearchParams<{ confirm?: string }>();
  const [eventTypes, setEventTypes] = useState<EventType[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [configError, setConfigError] = useState("");
  const [picker, setPicker] = useState<Picker>(null);
  const [dateTarget, setDateTarget] = useState<DateTarget>(null);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [budgetText, setBudgetText] = useState("");
  const [budgetInvalid, setBudgetInvalid] = useState(false);
  const [sessionInput, setSessionInput] = useState<Record<string, { name: string; start: string; end: string }>>({});

  useEffect(() => {
    void Promise.all([getEventTypes(), getCities()])
      .then(([types, availableCities]) => {
        setEventTypes(types);
        setCities(availableCities);
        setConfigError("");
      })
      .catch(() => setConfigError("We couldn't load event details. Pull to try again."));
  }, []);

  useEffect(() => {
    if (draft) setBudgetText(paisaToInput(draft.budgetMaxMinor));
  }, [draft?.id]);

  useEffect(() => {
    if (confirm === "1" && user) setConfirmOpen(true);
  }, [confirm, user]);

  const eventType = eventTypes.find((option) => option.code === draft?.eventType);
  const missing = useMemo(() => missingForSubmit(draft), [draft]);
  const submitBody = draft ? toSubmitBody(draft) : null;
  const ready = !draftLoading && !draftError && !budgetInvalid && !submitting && missing.length === 0 && submitBody !== null;

  const roughGuide = useMemo(() => {
    let low = 0n;
    let high = 0n;
    let openEnded = false;
    let pricedByTeam = 0;
    const guests = BigInt(draft?.guestCount ?? 1);
    for (const item of draft?.items ?? []) {
      const price = item.priceDisplay;
      if (!price || !["venues", "catering"].includes(item.categorySlug ?? "") || price.mode === "on_request" || !price.from || price.unit === "per_dish") {
        pricedByTeam += 1;
        continue;
      }
      let from = BigInt(price.from);
      let to = price.to ? BigInt(price.to) : null;
      if (price.unit === "per_head") {
        from *= guests;
        if (to !== null) to *= guests;
      }
      low += from;
      if (to === null) openEnded = true;
      else high += to;
    }
    return {
      low: low.toString(),
      high: high.toString(),
      openEnded,
      pricedByTeam,
      count: draft?.items.length ?? 0,
    };
  }, [draft]);

  function choose(option: ChoiceOption) {
    setPicker(null);
    if (picker === "city") {
      void updateDraft({ citySlug: option.value || undefined });
      return;
    }
    const nextType = eventTypes.find((item) => item.code === option.value);
    const firstDate = draft?.sessions[0]?.date;
    const nextSessions = nextType && firstDate ? sessionsFromDate(nextType, firstDate) : [];
    const validKeys = new Set(nextSessions.map((session) => session.key));
    void updateDraft({
      eventType: option.value || undefined,
      sessions: nextSessions,
      items: draft?.items.filter((item) => !item.sessionKey || validKeys.has(item.sessionKey)) ?? [],
    });
  }

  function openDatePicker(target: DateTarget) {
    setDateTarget(target);
  }

  async function onDatePicked(event: DateTimePickerEvent, value?: Date) {
    const target = dateTarget;
    setDateTarget(null);
    if (event.type !== "set" || !value || !draft) return;
    const isoDate = selectedDate(value);
    if (target === "first") {
      const sessions = sessionsFromDate(eventType, isoDate);
      const validKeys = new Set(sessions.map((session) => session.key));
      await updateDraft({
        sessions,
        items: draft.items.filter((item) => !item.sessionKey || validKeys.has(item.sessionKey)),
      });
      return;
    }
    if (target) {
      await updateDraft({
        sessions: draft.sessions.map((session) => session.key === target ? { ...session, date: isoDate } : session),
      });
    }
  }

  async function addSession() {
    if (!draft || draft.sessions.length >= 10) return;
    const used = new Set(draft.sessions.map((session) => session.key));
    let index = 1;
    while (used.has(`day-${index}`)) index += 1;
    const first = draft.sessions[0];
    const next = planSessionSchema.safeParse({
      key: `day-${index}`,
      name: "Event",
      date: first?.date ?? todayPkt(),
      start: "18:00",
      end: "23:00",
    });
    if (next.success) await updateDraft({ sessions: [...draft.sessions, next.data] });
  }

  async function removeSession(key: string) {
    if (!draft) return;
    const sessions = draft.sessions.filter((session) => session.key !== key);
    await updateDraft({
      sessions,
      items: draft.items.filter((item) => item.sessionKey !== key),
    });
  }

  async function updateSession(key: string, patch: Partial<PlanSession>) {
    if (!draft) return;
    const sessions = draft.sessions.map((session) => session.key === key ? { ...session, ...patch } : session);
    const parsed = sessions.map((session) => planSessionSchema.safeParse(session));
    if (parsed.some((result) => !result.success)) {
      setSessionInput((current) => ({
        ...current,
        [key]: {
          name: patch.name ?? current[key]?.name ?? draft.sessions.find((session) => session.key === key)?.name ?? "",
          start: patch.start ?? current[key]?.start ?? draft.sessions.find((session) => session.key === key)?.start ?? "",
          end: patch.end ?? current[key]?.end ?? draft.sessions.find((session) => session.key === key)?.end ?? "",
        },
      }));
      return;
    }
    await updateDraft({ sessions });
    setSessionInput((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  async function saveBudget(value: string) {
    setBudgetText(value);
    if (!draft) return;
    const budgetMaxMinor = rupeesToPaisa(value);
    if (value.trim() && budgetMaxMinor === undefined) {
      setBudgetInvalid(true);
      setMessage("Enter a valid maximum budget in PKR.");
      return;
    }
    setBudgetInvalid(false);
    setMessage("");
    await updateDraft({ budgetMaxMinor });
  }

  async function sendPlan() {
    if (!draft || !submitBody) return;
    setSubmitting(true);
    setMessage("");
    try {
      const plan = await api<{ id: string }>("/api/plans", { method: "POST", auth: true, body: submitBody });
      await clear();
      router.push(`/plan/${plan.id}`);
    } catch (err) {
      setMessage(err instanceof MobileApiError ? err.message : "We couldn't send your plan. Try again.");
    } finally {
      setSubmitting(false);
      setConfirmOpen(false);
    }
  }

  function startSend() {
    if (!ready) return;
    if (!user) {
      router.push({ pathname: "/sign-in", params: { next: "send-plan" } });
      return;
    }
    setConfirmOpen(true);
  }

  const pickerOptions: ChoiceOption[] = picker === "eventType"
    ? eventTypes.map((option) => ({ label: option.name, value: option.code }))
    : cities.map((city) => ({ label: city.name, value: city.slug }));

  if (draftLoading) return <View style={styles.center}><ActivityIndicator color={colors.red} /></View>;

  return (
    <>
      <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>My plan</Text>
        {configError ? <Text style={styles.message}>{configError}</Text> : null}
        {draftError ? <Text style={styles.message}>{draftError}</Text> : null}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Your event</Text>
          <Pressable style={styles.selector} accessibilityRole="button" onPress={() => setPicker("eventType")}>
            <Text style={styles.selectorLabel}>Event type</Text>
            <Text style={styles.selectorValue}>{eventType?.name ?? "Choose an event type"}</Text>
          </Pressable>
          <Pressable style={styles.selector} accessibilityRole="button" onPress={() => setPicker("city")}>
            <Text style={styles.selectorLabel}>City</Text>
            <Text style={styles.selectorValue}>{cities.find((city) => city.slug === draft?.citySlug)?.name ?? "Choose a city"}</Text>
          </Pressable>
          <Text style={styles.label}>Guests</Text>
          <TextInput
            value={draft?.guestCount === undefined ? "" : String(draft.guestCount)}
            onChangeText={(value) => {
              const count = value ? Number(value) : undefined;
              if (!value || Number.isInteger(count) && count! > 0 && count! <= 100_000) {
                void updateDraft({ guestCount: count });
              }
            }}
            style={styles.input}
            keyboardType="number-pad"
            accessibilityLabel="Expected number of guests"
          />
          <Text style={styles.label}>Maximum budget (PKR, optional)</Text>
          <TextInput value={budgetText} onChangeText={(value) => void saveBudget(value)} style={styles.input} keyboardType="decimal-pad" accessibilityLabel="Maximum budget in Pakistani rupees" />
          <Text style={styles.label}>Event title (optional)</Text>
          <TextInput value={draft?.title ?? ""} onChangeText={(value) => void updateDraft({ title: value || undefined })} style={styles.input} maxLength={160} accessibilityLabel="Event title" />
          <Text style={styles.label}>Notes for our team (optional)</Text>
          <TextInput value={draft?.notes ?? ""} onChangeText={(value) => void updateDraft({ notes: value || undefined })} style={[styles.input, styles.multiline]} maxLength={600} multiline accessibilityLabel="Notes for the Mehflix team" />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Days and times</Text>
          <Text style={styles.hint}>Times are Pakistan time (PKT). If an end time is at or before the start time, the session continues past midnight.</Text>
          {draft?.sessions.map((session) => {
            const values = sessionInput[session.key] ?? session;
            return (
              <View key={session.key} style={styles.session}>
                <TextInput value={values.name} onChangeText={(name) => {
                  setSessionInput((current) => ({ ...current, [session.key]: { ...values, name } }));
                  if (name.trim()) void updateSession(session.key, { name });
                }} style={styles.input} placeholder="Session name" maxLength={80} accessibilityLabel={`${session.name} session name`} />
                <Pressable style={styles.dateButton} onPress={() => openDatePicker(session.key)} accessibilityRole="button">
                  <Text style={styles.dateText}>{session.date}</Text>
                </Pressable>
                <View style={styles.timeRow}>
                  <TextInput value={values.start} onChangeText={(start) => {
                    setSessionInput((current) => ({ ...current, [session.key]: { ...values, start } }));
                    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(start)) void updateSession(session.key, { start });
                  }} style={[styles.input, styles.timeInput]} placeholder="Starts (HH:MM)" accessibilityLabel={`${session.name} start time in Pakistan time`} />
                  <TextInput value={values.end} onChangeText={(end) => {
                    setSessionInput((current) => ({ ...current, [session.key]: { ...values, end } }));
                    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(end)) void updateSession(session.key, { end });
                  }} style={[styles.input, styles.timeInput]} placeholder="Ends (HH:MM)" accessibilityLabel={`${session.name} end time in Pakistan time`} />
                </View>
                <Pressable style={styles.removeSession} onPress={() => void removeSession(session.key)} accessibilityRole="button" accessibilityLabel={`Remove ${session.name}`}>
                  <Text style={styles.removeText}>Remove day</Text>
                </Pressable>
              </View>
            );
          })}
          <Pressable style={styles.dateButton} onPress={() => openDatePicker("first")} accessibilityRole="button">
            <Text style={styles.dateText}>{draft?.sessions[0]?.date ? "Change first event date" : "Choose the first event date"}</Text>
          </Pressable>
          <Pressable disabled={!draft?.sessions.length || draft.sessions.length >= 10} style={[styles.addSession, (!draft?.sessions.length || draft.sessions.length >= 10) && styles.disabled]} onPress={() => void addSession()} accessibilityRole="button">
            <Text style={styles.addSessionText}>+ Add another day</Text>
          </Pressable>
          {eventType?.defaultSessions.length ? <Text style={styles.hint}>Choosing an event type fills in its usual functions for consecutive dates.</Text> : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Vendors in your plan</Text>
          {!draft?.items.length ? <Text style={styles.hint}>Explore vendors and add the ones you want our team to coordinate.</Text> : draft.items.map((item, index) => (
            <View key={`${item.vendorId}-${item.sessionKey ?? index}`} style={styles.itemRow}>
              <View style={styles.itemCopy}>
                <Text style={styles.itemName}>{item.vendorName ?? item.slug}</Text>
                <Text style={styles.hint}>{item.categorySlug ? item.categorySlug.replace(/_/g, " ") : "Vendor"}{item.sessionKey ? ` · ${draft.sessions.find((session) => session.key === item.sessionKey)?.name ?? ""}` : ""}</Text>
                {item.notes ? <Text style={styles.hint}>Note: {item.notes}</Text> : null}
              </View>
              <Pressable onPress={() => void removeItem(item.vendorId, item.sessionKey)} accessibilityRole="button" accessibilityLabel={`Remove ${item.vendorName ?? item.slug}`}>
                <Text style={styles.removeText}>Remove</Text>
              </Pressable>
            </View>
          ))}
          <Pressable style={styles.secondary} onPress={() => router.push("/(tabs)")}>
            <Text style={styles.secondaryText}>Browse vendors</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Rough guide</Text>
          <Text style={styles.roughLine}>Vendors in plan: {roughGuide.count}</Text>
          <Text style={styles.roughLine}>
            Listed prices: {roughGuide.low !== "0" ? roughGuide.openEnded || roughGuide.high === roughGuide.low
              ? `from ${formatPaisa(roughGuide.low)}`
              : `${formatPaisa(roughGuide.low)} – ${formatPaisa(roughGuide.high)}`
              : "—"}
          </Text>
          <Text style={styles.roughLine}>Priced by our team: {roughGuide.pricedByTeam}</Text>
          <Text style={styles.hint}>This is only a guide from venues and catering. Our team confirms your final prices.</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Before you send</Text>
          {missing.map((item) => <Text key={item} style={styles.checklistItem}>○ {item}</Text>)}
          {missing.length === 0 ? <Text style={styles.ready}>✓ Your plan is ready to send.</Text> : null}
        </View>
        {message ? <Text style={styles.message} accessibilityLiveRegion="polite">{message}</Text> : null}
        <Pressable disabled={!ready} style={[styles.primary, !ready && styles.disabled]} onPress={startSend} accessibilityRole="button">
          <Text style={styles.primaryText}>{submitting ? "Sending…" : user ? "Send to Mehflix" : "Sign in and send"}</Text>
        </Pressable>
      </ScrollView>

      <ChoiceModal
        visible={picker !== null}
        title={picker === "eventType" ? "Choose an event type" : "Choose a city"}
        options={pickerOptions}
        onChoose={choose}
        onClose={() => setPicker(null)}
      />
      {dateTarget ? (
        <DateTimePicker
          value={localDate(dateTarget === "first" ? draft?.sessions[0]?.date ?? todayPkt() : draft?.sessions.find((session) => session.key === dateTarget)?.date ?? todayPkt())}
          mode="date"
          display="default"
          minimumDate={localDate(todayPkt())}
          onChange={onDatePicked}
        />
      ) : null}
      <Modal visible={confirmOpen} transparent animationType="fade" onRequestClose={() => setConfirmOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.sectionTitle}>Send this plan to Mehflix?</Text>
            <Text style={styles.hint}>Our team will check availability and prices with your selected vendors.</Text>
            <Pressable disabled={submitting} style={[styles.primary, submitting && styles.disabled]} onPress={() => void sendPlan()}>
              <Text style={styles.primaryText}>{submitting ? "Sending…" : "Yes, send my plan"}</Text>
            </Pressable>
            <Pressable disabled={submitting} style={styles.secondary} onPress={() => setConfirmOpen(false)}>
              <Text style={styles.secondaryText}>Not yet</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 40 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper },
  title: { color: colors.navy, fontSize: 28, fontWeight: "800", marginBottom: 14 },
  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 16, marginBottom: 12 },
  sectionTitle: { color: colors.navy, fontSize: 18, fontWeight: "800", marginBottom: 8 },
  selector: { minHeight: 52, justifyContent: "center", borderBottomWidth: 1, borderBottomColor: colors.line },
  selectorLabel: { color: colors.muted, fontSize: 12 },
  selectorValue: { color: colors.navy, fontWeight: "700", marginTop: 2 },
  label: { color: colors.navy, fontWeight: "700", marginTop: 8, marginBottom: 6 },
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 12, color: colors.navy, backgroundColor: colors.paper, marginTop: 8 },
  multiline: { minHeight: 88, textAlignVertical: "top", paddingTop: 12 },
  hint: { color: colors.muted, marginTop: 4, lineHeight: 20 },
  session: { borderTopWidth: 1, borderTopColor: colors.line, paddingVertical: 10 },
  dateButton: { minHeight: 48, justifyContent: "center", borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 12, marginTop: 8 },
  dateText: { color: colors.navy, fontWeight: "700" },
  timeRow: { flexDirection: "row", gap: 8 },
  timeInput: { flex: 1, minWidth: 0 },
  removeSession: { minHeight: 44, justifyContent: "center", alignSelf: "flex-end", paddingHorizontal: 8 },
  removeText: { color: colors.red, fontWeight: "700" },
  addSession: { minHeight: 44, justifyContent: "center", marginTop: 6 },
  addSessionText: { color: colors.red, fontWeight: "800" },
  itemRow: { minHeight: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, borderTopWidth: 1, borderTopColor: colors.line, paddingVertical: 8 },
  itemCopy: { flex: 1 },
  itemName: { color: colors.navy, fontWeight: "800" },
  secondary: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.navy, alignItems: "center", justifyContent: "center", marginTop: 10 },
  secondaryText: { color: colors.navy, fontWeight: "800" },
  roughLine: { color: colors.navy, marginTop: 5 },
  checklistItem: { color: colors.muted, marginTop: 6, lineHeight: 20 },
  ready: { color: colors.success, marginTop: 6, lineHeight: 20, fontWeight: "700" },
  message: { color: colors.red, marginVertical: 8 },
  primary: { minHeight: 52, borderRadius: 12, backgroundColor: colors.red, alignItems: "center", justifyContent: "center", marginTop: 4, paddingHorizontal: 12 },
  primaryText: { color: colors.white, fontWeight: "800", fontSize: 16 },
  disabled: { opacity: 0.55 },
  modalBackdrop: { flex: 1, justifyContent: "center", backgroundColor: "#00000080", padding: 20 },
  modalCard: { backgroundColor: colors.white, borderRadius: 16, padding: 20 },
});
