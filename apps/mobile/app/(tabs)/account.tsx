import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";

import { api, MobileApiError } from "@/src/api";
import { useAuth } from "@/src/auth";
import { colors } from "@/src/theme";

type PlanSummary = { id: string; status: string; submittedAt: string; event: { title: string; guestCount: number | null }; itemCount: number };

export default function AccountScreen() {
  const { user, logout, loading } = useAuth();
  const [plans, setPlans] = useState<PlanSummary[]>([]);
  const [plansLoading, setPlansLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    setPlansLoading(true);
    void api<PlanSummary[] | { data: PlanSummary[] }>("/api/plans", { auth: true })
      .then((data) => setPlans(Array.isArray(data) ? data : data.data))
      .catch((err) => setError(err instanceof MobileApiError ? err.message : "Could not load plans."))
      .finally(() => setPlansLoading(false));
  }, [user]);

  if (loading) return <View style={styles.center}><ActivityIndicator color={colors.plum} /></View>;
  if (!user) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Welcome to Mehflix</Text>
        <Text style={styles.subtitle}>Sign in to send plans, pay securely and track events.</Text>
        <Pressable style={styles.primary} onPress={() => router.push("/sign-in")}><Text style={styles.primaryText}>Sign in</Text></Pressable>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>{user.displayName ?? "Your account"}</Text>
      <Text style={styles.subtitle}>{user.email}</Text>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>My plans</Text>
        {plansLoading ? <ActivityIndicator color={colors.plum} /> : error ? <Text style={styles.error}>{error}</Text> : plans.length === 0 ? (
          <Text style={styles.muted}>No plans yet.</Text>
        ) : plans.map((plan) => (
          <Pressable key={plan.id} style={styles.plan} onPress={() => router.push(`/plan/${plan.id}`)}>
            <Text style={styles.planTitle}>{plan.event.title}</Text>
            <Text style={styles.muted}>{plan.status.replaceAll("_", " ")} · {plan.itemCount} vendors</Text>
          </Pressable>
        ))}
      </View>
      <Pressable style={styles.secondary} onPress={() => void logout()}><Text style={styles.secondaryText}>Sign out</Text></Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.cream },
  content: { padding: 16, paddingBottom: 40 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.cream, padding: 24 },
  title: { color: colors.plum, fontSize: 28, fontWeight: "800", textAlign: "center" },
  subtitle: { color: colors.muted, marginTop: 8, marginBottom: 18, textAlign: "center" },
  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 16, marginBottom: 12 },
  sectionTitle: { color: colors.ink, fontSize: 18, fontWeight: "800", marginBottom: 8 },
  plan: { borderTopWidth: 1, borderTopColor: colors.line, paddingVertical: 12 },
  planTitle: { color: colors.ink, fontWeight: "800" },
  muted: { color: colors.muted, marginTop: 3 },
  error: { color: colors.danger },
  primary: { minWidth: 180, minHeight: 52, borderRadius: 12, backgroundColor: colors.plum, alignItems: "center", justifyContent: "center" },
  primaryText: { color: colors.white, fontWeight: "800", fontSize: 16 },
  secondary: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.plum, alignItems: "center", justifyContent: "center" },
  secondaryText: { color: colors.plum, fontWeight: "800" },
});
