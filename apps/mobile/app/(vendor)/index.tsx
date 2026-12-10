import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { formatPaisa } from "@mehflix/shared";

import { MobileApiError } from "@/src/api";
import {
  getVendorBookings,
  getVendorEarnings,
  getVendorProfile,
  getVendorRequests,
  pktDateTime,
  type VendorBooking,
  type VendorEarnings,
  type VendorProfile,
} from "@/src/vendor";
import { colors } from "@/src/theme";

function message(error: unknown) {
  return error instanceof MobileApiError ? error.message : "We couldn't load this. Pull to try again.";
}

export default function VendorDashboardScreen() {
  const [profile, setProfile] = useState<VendorProfile | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [bookings, setBookings] = useState<VendorBooking[]>([]);
  const [earnings, setEarnings] = useState<VendorEarnings | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (pull = false) => {
    if (pull) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const [nextProfile, requests, nextBookings, nextEarnings] = await Promise.all([
        getVendorProfile(),
        getVendorRequests("pending"),
        getVendorBookings(),
        getVendorEarnings(),
      ]);
      setProfile(nextProfile);
      setPendingCount(requests.length);
      setBookings(nextBookings);
      setEarnings(nextEarnings);
    } catch (err) {
      setError(message(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const nextBooking = bookings
    .filter((booking) => ["accepted", "paid"].includes(booking.status) && new Date(booking.startsAt) >= new Date())
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0];

  if (loading) return <View style={styles.center}><ActivityIndicator color={colors.red} /></View>;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
    >
      <Text style={styles.title}>Welcome, {profile?.businessName ?? "vendor"}</Text>
      {profile ? <Text style={styles.subtitle}>{profile.category.name} · {profile.city.name}</Text> : null}
      {error ? <Pressable accessibilityRole="button" onPress={() => void load()}><Text style={styles.error}>{error} Tap to retry.</Text></Pressable> : null}

      {earnings ? (
        <View style={styles.row}>
          <View style={[styles.card, styles.half]}>
            <Text style={styles.metricLabel}>Owed by Mehflix</Text>
            <Text style={styles.metric}>{formatPaisa(earnings.managedOwedMinor)}</Text>
            <Text style={styles.meta}>{earnings.managedOwedBookings} completed bookings</Text>
          </View>
          <View style={[styles.card, styles.half]}>
            <Text style={styles.metricLabel}>Upcoming value</Text>
            <Text style={styles.metric}>{formatPaisa(earnings.managedUpcomingMinor)}</Text>
            <Text style={styles.meta}>{earnings.managedUpcomingBookings} upcoming bookings</Text>
          </View>
        </View>
      ) : null}

      <Pressable accessibilityRole="button" style={styles.card} onPress={() => router.push("/(vendor)/requests")}>
        <Text style={styles.cardTitle}>Requests from Mehflix</Text>
        <Text style={styles.meta}>{pendingCount} waiting for your response</Text>
      </Pressable>

      {nextBooking ? (
        <Pressable accessibilityRole="button" style={styles.card} onPress={() => router.push("/(vendor)/bookings")}>
          <Text style={styles.cardTitle}>Next booking</Text>
          <Text style={styles.meta}>{nextBooking.eventType?.name ?? "Event"} · {pktDateTime(nextBooking.startsAt)}</Text>
          {nextBooking.city ? <Text style={styles.meta}>{nextBooking.city}</Text> : null}
        </Pressable>
      ) : (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>No upcoming bookings</Text>
          <Text style={styles.meta}>New confirmed bookings will appear here.</Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 36, gap: 12 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper },
  title: { color: colors.navy, fontSize: 26, fontWeight: "800" },
  subtitle: { color: colors.muted, marginTop: -6 },
  row: { flexDirection: "row", gap: 10 },
  half: { flex: 1 },
  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 15, gap: 5 },
  metricLabel: { color: colors.muted, fontWeight: "700" },
  metric: { color: colors.navy, fontSize: 18, fontWeight: "800" },
  cardTitle: { color: colors.navy, fontSize: 17, fontWeight: "800" },
  meta: { color: colors.muted, lineHeight: 20 },
  error: { color: colors.red, lineHeight: 22 },
});
