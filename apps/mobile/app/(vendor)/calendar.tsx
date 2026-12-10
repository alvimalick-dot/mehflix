import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { MobileApiError } from "@/src/api";
import {
  addVendorAvailability,
  daysInRange,
  deleteVendorAvailability,
  getVendorAvailability,
  getVendorBookings,
  getVendorProfile,
  parseVendorAvailability,
  pktDate,
  type VendorAvailability,
  type VendorBooking,
  type VendorProfile,
} from "@/src/vendor";
import { colors } from "@/src/theme";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function message(error: unknown) {
  return error instanceof MobileApiError ? error.message : "We couldn't load this. Pull to try again.";
}

function monthFor(date: Date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function nextMonth(month: string, delta: number) {
  const [year, value] = month.split("-").map(Number);
  return monthFor(new Date(Date.UTC(year!, value! - 1 + delta, 1)));
}

function daysForMonth(month: string) {
  const [year, value] = month.split("-").map(Number);
  const count = new Date(Date.UTC(year!, value!, 0)).getUTCDate();
  const offset = new Date(Date.UTC(year!, value! - 1, 1)).getUTCDay();
  return [...Array(offset).fill(null), ...Array.from({ length: count }, (_, day) => `${month}-${String(day + 1).padStart(2, "0")}`)];
}

function nextDay(date: string) {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}

function pktMidnight(date: string) {
  return new Date(`${date}T00:00:00+05:00`).toISOString();
}

export default function VendorCalendarScreen() {
  const [profile, setProfile] = useState<VendorProfile | null>(null);
  const [availability, setAvailability] = useState<VendorAvailability[]>([]);
  const [bookings, setBookings] = useState<VendorBooking[]>([]);
  const [month, setMonth] = useState(() => pktDate(new Date()).slice(0, 7));
  const [selected, setSelected] = useState("");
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
      const nextProfile = await getVendorProfile();
      const [nextAvailability, nextBookings] = await Promise.all([
        getVendorAvailability(nextProfile.id),
        getVendorBookings(),
      ]);
      setProfile(nextProfile);
      setAvailability(nextAvailability);
      setBookings(nextBookings);
    } catch (err) {
      setError(message(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const bookedDays = useMemo(() => new Set(bookings
    .filter((booking) => ["accepted", "paid", "completed"].includes(booking.status))
    .flatMap((booking) => daysInRange(booking.startsAt, booking.endsAt))), [bookings]);
  const blockedDays = useMemo(() => {
    const result = new Map<string, VendorAvailability>();
    availability.filter((item) => item.kind === "blackout").forEach((item) => {
      daysInRange(item.startAt, item.endAt).forEach((day) => {
        if (!result.has(day)) result.set(day, item);
      });
    });
    return result;
  }, [availability]);
  const days = useMemo(() => daysForMonth(month), [month]);
  const selectedBlock = selected ? blockedDays.get(selected) : undefined;
  const selectedBooked = selected ? bookedDays.has(selected) : false;

  async function changeAvailability() {
    if (!profile || !selected || selectedBooked) return;
    setError("");
    setSuccess("");
    setBusy(true);
    try {
      if (selectedBlock) {
        await deleteVendorAvailability(profile.id, selectedBlock.id);
        setSuccess(`${selected} is available again.`);
      } else {
        const parsed = parseVendorAvailability({
          kind: "blackout",
          startAt: pktMidnight(selected),
          endAt: pktMidnight(nextDay(selected)),
          timezone: "Asia/Karachi",
        });
        if (!parsed.success) {
          setError(parsed.error.issues[0]?.message ?? "Choose a valid date.");
          return;
        }
        await addVendorAvailability(profile.id, parsed.data);
        setSuccess(`${selected} is blocked.`);
      }
      await load(true);
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : "We couldn't update availability. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <View style={styles.center}><ActivityIndicator color={colors.red} /></View>;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
    >
      <Text style={styles.title}>Availability calendar</Text>
      <Text style={styles.subtitle}>Dates and booking times use Pakistan time.</Text>
      {error ? <Pressable accessibilityRole="button" onPress={() => void load()}><Text style={styles.error}>{error} Tap to retry.</Text></Pressable> : null}
      <View style={styles.card}>
        <View style={styles.monthHeader}>
          <Pressable accessibilityRole="button" accessibilityLabel="Previous month" style={styles.monthButton} onPress={() => { setMonth((value) => nextMonth(value, -1)); setSelected(""); setSuccess(""); }}>
            <Text style={styles.monthButtonText}>‹</Text>
          </Pressable>
          <Text style={styles.monthTitle}>{new Intl.DateTimeFormat("en-PK", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`))}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Next month" style={styles.monthButton} onPress={() => { setMonth((value) => nextMonth(value, 1)); setSelected(""); setSuccess(""); }}>
            <Text style={styles.monthButtonText}>›</Text>
          </Pressable>
        </View>
        <View style={styles.grid}>
          {WEEKDAYS.map((day) => <Text key={day} style={styles.weekday}>{day}</Text>)}
          {days.map((day, index) => {
            if (!day) return <View key={`blank-${index}`} style={styles.dayCell} />;
            const isBooked = bookedDays.has(day);
            const isBlocked = blockedDays.has(day);
            const isSelected = selected === day;
            return (
              <Pressable
                key={day}
                accessibilityRole="button"
                accessibilityLabel={`${day}${isBooked ? ", booked" : isBlocked ? ", unavailable" : ", available"}`}
                style={[styles.dayCell, isBooked && styles.booked, isBlocked && styles.blocked, isSelected && styles.selected]}
                onPress={() => { setSelected(day); setSuccess(""); }}
              >
                <Text style={[styles.dayText, (isBooked || isBlocked) && styles.markedText]}>{Number(day.slice(-2))}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.legend}>
          <Text style={styles.legendText}><Text style={styles.bookedLegend}>●</Text> Booked</Text>
          <Text style={styles.legendText}><Text style={styles.blockedLegend}>●</Text> Unavailable</Text>
          <Text style={styles.legendText}><Text style={styles.openLegend}>○</Text> Available</Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.section}>Selected date</Text>
        <Text style={styles.body}>{selected || "Choose a date on the calendar."}</Text>
        {selectedBooked ? <Text style={styles.status}>A Mehflix booking is scheduled for this date.</Text> : null}
        {selected && !selectedBooked ? (
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            style={[selectedBlock ? styles.secondary : styles.primary, busy && styles.disabled]}
            onPress={() => void changeAvailability()}
          >
            <Text style={selectedBlock ? styles.secondaryText : styles.primaryText}>
              {busy ? "Updating…" : selectedBlock ? "Unblock this date" : "Block this date"}
            </Text>
          </Pressable>
        ) : null}
        {success ? <Text style={styles.success}>{success}</Text> : null}
      </View>

      {bookings.length === 0 && availability.length === 0 && !error ? (
        <Text style={styles.empty}>Your calendar is clear. Select a date to mark it unavailable.</Text>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 36, gap: 12 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper },
  title: { color: colors.navy, fontSize: 24, fontWeight: "800" },
  subtitle: { color: colors.muted },
  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 14, gap: 10 },
  monthHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  monthButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  monthButtonText: { color: colors.navy, fontSize: 30, lineHeight: 34 },
  monthTitle: { color: colors.navy, fontSize: 17, fontWeight: "800" },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  weekday: { width: "14.2857%", textAlign: "center", color: colors.muted, fontWeight: "700", paddingVertical: 8 },
  dayCell: { width: "14.2857%", minHeight: 44, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "transparent", borderRadius: 10 },
  dayText: { color: colors.navy, fontWeight: "600" },
  booked: { backgroundColor: "#e5e9ef" },
  blocked: { backgroundColor: "#fce8e7" },
  markedText: { color: colors.red, textDecorationLine: "line-through" },
  selected: { borderColor: colors.navy },
  legend: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 6 },
  legendText: { color: colors.muted, fontSize: 12 },
  bookedLegend: { color: colors.muted },
  blockedLegend: { color: colors.red },
  openLegend: { color: colors.success },
  section: { color: colors.navy, fontWeight: "800", fontSize: 17 },
  body: { color: colors.muted },
  status: { color: colors.red, fontWeight: "700" },
  primary: { minHeight: 48, borderRadius: 12, backgroundColor: colors.red, alignItems: "center", justifyContent: "center" },
  primaryText: { color: colors.white, fontWeight: "800" },
  secondary: { minHeight: 48, borderWidth: 1, borderColor: colors.navy, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  secondaryText: { color: colors.navy, fontWeight: "800" },
  disabled: { opacity: 0.55 },
  success: { color: colors.success, fontWeight: "700" },
  empty: { color: colors.muted, textAlign: "center", lineHeight: 21, padding: 8 },
  error: { color: colors.red, lineHeight: 21 },
});
