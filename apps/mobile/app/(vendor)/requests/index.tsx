import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";

import { MobileApiError } from "@/src/api";
import { getVendorRequests, pktDateTime, type VendorRequest } from "@/src/vendor";
import { colors } from "@/src/theme";

function message(error: unknown) {
  return error instanceof MobileApiError ? error.message : "We couldn't load this. Pull to try again.";
}

const STATUS: Record<VendorRequest["vendorStatus"], string> = {
  pending: "Awaiting your response",
  confirmed: "You marked this available",
  declined: "You marked this unavailable",
  replaced: "Request replaced",
};

export default function VendorRequestsScreen() {
  const [requests, setRequests] = useState<VendorRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (pull = false) => {
    if (pull) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      setRequests(await getVendorRequests("all"));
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
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.content}
      data={requests}
      keyExtractor={(item) => item.itemId}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
      ListHeaderComponent={<Text style={styles.title}>Requests from Mehflix</Text>}
      ListEmptyComponent={error
        ? <Pressable accessibilityRole="button" onPress={() => void load()}><Text style={styles.error}>{error} Tap to retry.</Text></Pressable>
        : <Text style={styles.empty}>No requests yet. New requests from the Mehflix team will appear here.</Text>}
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${item.eventType?.name ?? "Event"} request, ${STATUS[item.vendorStatus]}`}
          style={styles.card}
          onPress={() => router.push(`/(vendor)/requests/${item.itemId}`)}
        >
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>{item.eventType?.name ?? "Event request"}</Text>
            <Text style={styles.status}>{STATUS[item.vendorStatus]}</Text>
          </View>
          <Text style={styles.meta}>{item.session?.name ?? "Event session"} · {item.session ? pktDateTime(item.session.startsAt) : "Date to be confirmed"}</Text>
          {item.city ? <Text style={styles.meta}>{item.city}{item.guestCount ? ` · ${item.guestCount.toLocaleString("en-PK")} guests` : ""}</Text> : null}
          <Text style={styles.meta}>Customer: {item.customerFirstName ?? "Customer"}</Text>
          {item.package ? <Text style={styles.meta}>Package: {item.package.name}</Text> : null}
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 36, gap: 12 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper },
  title: { color: colors.navy, fontSize: 24, fontWeight: "800", marginBottom: 6 },
  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 15, padding: 15, gap: 5 },
  cardHeader: { gap: 4 },
  cardTitle: { color: colors.navy, fontSize: 17, fontWeight: "800" },
  status: { color: colors.red, fontWeight: "700" },
  meta: { color: colors.muted, lineHeight: 20 },
  empty: { color: colors.muted, textAlign: "center", lineHeight: 22, marginTop: 24 },
  error: { color: colors.red, lineHeight: 22, marginTop: 20 },
});
