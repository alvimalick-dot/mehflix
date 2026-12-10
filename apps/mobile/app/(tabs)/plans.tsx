import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { PLAN_STATUS_LABEL, type PlanStatus } from "@mehflix/shared";

import { api, MobileApiError } from "@/src/api";
import { useAuth } from "@/src/auth";
import { colors } from "@/src/theme";

type PlanSummary = {
  id: string;
  status: PlanStatus;
  submittedAt: string;
  event: { title: string; guestCount: number | null; startsAt: string | null };
  itemCount: number;
};

function formattedDate(value: string) {
  return new Date(value).toLocaleDateString("en-PK", { dateStyle: "medium", timeZone: "Asia/Karachi" });
}

export default function MyPlansScreen() {
  const { user, loading: authLoading } = useAuth();
  const [plans, setPlans] = useState<PlanSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (pull = false) => {
    if (!user) {
      setPlans([]);
      setLoading(false);
      return;
    }
    if (pull) setRefreshing(true);
    setError("");
    try {
      const response = await api<{ data: PlanSummary[] } | PlanSummary[]>("/api/plans", { auth: true });
      setPlans(Array.isArray(response) ? response : response.data);
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : "We couldn't load your plans. Pull to try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => { void load(); }, [load]);

  if (authLoading || loading) return <View style={styles.center}><ActivityIndicator color={colors.red} /></View>;
  if (!user) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Sign in to see your plans</Text>
        <Pressable style={styles.primary} onPress={() => router.push("/sign-in")}><Text style={styles.primaryText}>Sign in</Text></Pressable>
      </View>
    );
  }

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.content}
      data={plans}
      keyExtractor={(plan) => plan.id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
      ListHeaderComponent={<Text style={styles.title}>My plans</Text>}
      ListEmptyComponent={error
        ? <Pressable onPress={() => void load()}><Text style={styles.error}>{error} Tap to retry.</Text></Pressable>
        : <Text style={styles.empty}>No plans yet. Build a plan and send it to Mehflix when you're ready.</Text>}
      renderItem={({ item }) => (
        <Pressable style={styles.card} accessibilityRole="button" onPress={() => router.push(`/plan/${item.id}`)}>
          <Text style={styles.planTitle}>{item.event.title}</Text>
          <Text style={styles.status}>{PLAN_STATUS_LABEL[item.status]}</Text>
          <Text style={styles.meta}>{item.itemCount} vendors · Sent {formattedDate(item.submittedAt)}</Text>
          {item.event.guestCount ? <Text style={styles.meta}>{item.event.guestCount.toLocaleString("en-PK")} guests</Text> : null}
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 40, gap: 12 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper, padding: 24 },
  title: { color: colors.navy, fontSize: 26, fontWeight: "800", marginBottom: 8 },
  card: { borderWidth: 1, borderColor: colors.line, borderRadius: 16, backgroundColor: colors.white, padding: 16, gap: 5 },
  planTitle: { color: colors.navy, fontSize: 18, fontWeight: "800" },
  status: { color: colors.red, fontWeight: "700" },
  meta: { color: colors.muted },
  empty: { color: colors.muted, textAlign: "center", lineHeight: 21, marginTop: 24 },
  error: { color: colors.red, textAlign: "center", marginTop: 24 },
  primary: { minHeight: 52, borderRadius: 12, backgroundColor: colors.red, justifyContent: "center", alignItems: "center", paddingHorizontal: 20 },
  primaryText: { color: colors.white, fontWeight: "800" },
});
