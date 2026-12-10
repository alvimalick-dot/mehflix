import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { formatPaisa } from "@mehflix/shared";

import { MobileApiError } from "@/src/api";
import { getVendorBookings, getVendorEarnings, pktDateTime, type VendorBooking, type VendorEarnings } from "@/src/vendor";
import { colors } from "@/src/theme";

function message(error: unknown) {
  return error instanceof MobileApiError ? error.message : "We couldn't load this. Pull to try again.";
}

export default function VendorBookingsScreen() {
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
      const [nextBookings, nextEarnings] = await Promise.all([getVendorBookings(), getVendorEarnings()]);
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
  if (loading) return <View style={styles.center}><ActivityIndicator color={colors.red} /></View>;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
    >
      <Text style={styles.title}>Bookings and earnings</Text>
      {error ? <Pressable accessibilityRole="button" onPress={() => void load()}><Text style={styles.error}>{error} Tap to retry.</Text></Pressable> : null}
      {earnings ? (
        <View style={styles.summary}>
          <View style={styles.card}>
            <Text style={styles.label}>Owed for completed events</Text>
            <Text style={styles.amount}>{formatPaisa(earnings.managedOwedMinor)}</Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.label}>Upcoming booking value</Text>
            <Text style={styles.amount}>{formatPaisa(earnings.managedUpcomingMinor)}</Text>
          </View>
          <Text style={styles.note}>These figures are Mehflix-managed vendor costs, not customer prices.</Text>
        </View>
      ) : null}
      {!bookings.length && !error ? <Text style={styles.empty}>No bookings yet. Confirmed Mehflix bookings will appear here.</Text> : null}
      {bookings.map((booking) => (
        <View key={booking.id} style={styles.card}>
          <Text style={styles.cardTitle}>{booking.eventType?.name ?? "Event booking"}</Text>
          <Text style={styles.body}>{pktDateTime(booking.startsAt)} – {pktDateTime(booking.endsAt)}</Text>
          {booking.city ? <Text style={styles.body}>City: {booking.city}</Text> : null}
          {booking.guestCount ? <Text style={styles.body}>Guests: {booking.guestCount.toLocaleString("en-PK")}</Text> : null}
          <Text style={styles.body}>Customer: {booking.customerFirstName ?? "Customer"}</Text>
          {booking.package ? <Text style={styles.body}>Package: {booking.package.name}</Text> : null}
          <Text style={styles.status}>Status: {booking.status}</Text>
          {booking.vendorCostMinor ? <Text style={styles.body}>Your cost: {formatPaisa(booking.vendorCostMinor)}</Text> : null}
          {booking.eventManager ? (
            <View style={styles.manager}>
              <Text style={styles.section}>Event manager</Text>
              <Text style={styles.body}>{booking.eventManager.name ?? "Mehflix event manager"}</Text>
              {booking.eventManager.phone ? (
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel={`Call event manager at ${booking.eventManager.phone}`}
                  style={styles.callButton}
                  onPress={() => void Linking.openURL(`tel:${booking.eventManager?.phone}`)}
                >
                  <Text style={styles.callText}>Call {booking.eventManager.phone}</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 36, gap: 12 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper },
  title: { color: colors.navy, fontSize: 24, fontWeight: "800" },
  summary: { gap: 8 },
  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 15, gap: 7 },
  label: { color: colors.muted, fontWeight: "700" },
  amount: { color: colors.navy, fontSize: 19, fontWeight: "800" },
  note: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  cardTitle: { color: colors.navy, fontSize: 18, fontWeight: "800" },
  body: { color: colors.muted, lineHeight: 21 },
  status: { color: colors.red, fontWeight: "700" },
  manager: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10, gap: 6, marginTop: 4 },
  section: { color: colors.navy, fontWeight: "800" },
  callButton: { alignSelf: "flex-start", minHeight: 44, justifyContent: "center", paddingHorizontal: 10 },
  callText: { color: colors.success, fontWeight: "800" },
  empty: { color: colors.muted, textAlign: "center", lineHeight: 22, marginTop: 18 },
  error: { color: colors.red, lineHeight: 21 },
});
