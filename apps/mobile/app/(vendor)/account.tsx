import { useState } from "react";
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";

import { useAuth } from "@/src/auth";
import { colors } from "@/src/theme";

export default function VendorAccountScreen() {
  const { user, logout, loading } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signOut() {
    setError("");
    setBusy(true);
    try {
      await logout();
      router.replace("/");
    } catch {
      setError("We couldn't sign you out. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <View style={styles.center}><ActivityIndicator color={colors.red} /></View>;
  if (!user) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Sign in to continue</Text>
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Text style={styles.title}>{user.displayName ?? "Vendor account"}</Text>
        <Text style={styles.body}>{user.email}</Text>
        <Text style={styles.body}>Phone: {user.phone ?? "Not added"}</Text>
      </View>
      <Text style={styles.note}>Manage your listing, packages, subscription, verification and media on the Mehflix website.</Text>
      <Pressable
        accessibilityRole="link"
        style={styles.primary}
        onPress={() => void Linking.openURL(`${(process.env.EXPO_PUBLIC_WEB_URL ?? "https://mehflix.pk").replace(/\/$/, "")}/partner/listing`)}
      >
        <Text style={styles.primaryText}>Manage on the website</Text>
      </Pressable>
      <Pressable accessibilityRole="button" style={styles.secondary} onPress={() => router.push("/(vendor)/notifications")}>
        <Text style={styles.secondaryText}>Notifications and push settings</Text>
      </Pressable>
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      <Pressable accessibilityRole="button" disabled={busy} style={styles.secondary} onPress={() => void signOut()}>
        <Text style={styles.secondaryText}>{busy ? "Signing out…" : "Sign out"}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 36, gap: 12 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper },
  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 16, gap: 8 },
  title: { color: colors.navy, fontSize: 24, fontWeight: "800" },
  body: { color: colors.muted, lineHeight: 21 },
  note: { color: colors.muted, lineHeight: 22 },
  primary: { minHeight: 52, borderRadius: 12, backgroundColor: colors.red, alignItems: "center", justifyContent: "center" },
  primaryText: { color: colors.white, fontWeight: "800" },
  secondary: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.navy, alignItems: "center", justifyContent: "center" },
  secondaryText: { color: colors.navy, fontWeight: "800" },
  error: { color: colors.red, lineHeight: 21 },
});
