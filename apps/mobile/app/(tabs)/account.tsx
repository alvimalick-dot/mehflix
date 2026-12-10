import { useState } from "react";
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";

import { useAuth } from "@/src/auth";
import { colors } from "@/src/theme";

export default function AccountScreen() {
  const { user, logout, loading, authError } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState("");

  async function signOut() {
    setSigningOut(true);
    setError("");
    try {
      await logout();
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't sign you out. Please try again.");
    } finally {
      setSigningOut(false);
    }
  }

  if (loading) return <View style={styles.center}><ActivityIndicator color={colors.red} /></View>;
  if (!user) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Welcome to Mehflix</Text>
        <Text style={styles.subtitle}>{authError || "Sign in to send plans, pay securely and track events."}</Text>
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        <Pressable style={styles.primary} onPress={() => router.push("/sign-in")}><Text style={styles.primaryText}>Sign in</Text></Pressable>
      </View>
    );
  }

  if (user.roles.some((role) => role === "coordinator" || role === "super_admin")) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>The team desk is on the website</Text>
        <Text style={styles.subtitle}>Use the Mehflix website to manage plans and bookings.</Text>
        <Pressable style={styles.primary} onPress={() => void Linking.openURL(process.env.EXPO_PUBLIC_WEB_URL ?? "https://mehflix.pk")}>
          <Text style={styles.primaryText}>Open Mehflix website</Text>
        </Pressable>
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        <Pressable disabled={signingOut} style={[styles.secondary, signingOut && styles.disabled]} onPress={() => void signOut()}>
          <Text style={styles.secondaryText}>{signingOut ? "Signing out…" : "Sign out"}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Text style={styles.title}>{user.displayName ?? "Your account"}</Text>
        <Text style={styles.subtitle}>{user.email}</Text>
        <Text style={styles.subtitle}>Phone: {user.phone ?? "Not added"}</Text>
        <Text style={styles.subtitle}>{user.roles.includes("vendor") ? "Vendor account" : "Customer account"}</Text>
      </View>
      {user.roles.includes("vendor") ? (
        <Pressable style={styles.secondary} accessibilityRole="link" onPress={() => void Linking.openURL(process.env.EXPO_PUBLIC_WEB_URL ?? "https://mehflix.pk/partner/listing")}>
          <Text style={styles.secondaryText}>Manage your listing on the website</Text>
        </Pressable>
      ) : null}
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      <Pressable disabled={signingOut} style={[styles.secondary, signingOut && styles.disabled]} onPress={() => void signOut()}>
        <Text style={styles.secondaryText}>{signingOut ? "Signing out…" : "Sign out"}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 40 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper, padding: 24 },
  title: { color: colors.navy, fontSize: 28, fontWeight: "800", textAlign: "center" },
  subtitle: { color: colors.muted, marginTop: 8, marginBottom: 18, textAlign: "center" },
  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 16, marginBottom: 12 },
  primary: { minWidth: 180, minHeight: 52, borderRadius: 12, backgroundColor: colors.red, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  primaryText: { color: colors.white, fontWeight: "800", fontSize: 16 },
  secondary: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.navy, alignItems: "center", justifyContent: "center", marginTop: 10, paddingHorizontal: 16 },
  secondaryText: { color: colors.navy, fontWeight: "800" },
  disabled: { opacity: 0.55 },
  error: { color: colors.red, lineHeight: 21, marginTop: 8 },
});
