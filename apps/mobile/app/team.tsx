import { useState } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { Redirect, router } from "expo-router";

import { useAuth } from "@/src/auth";
import { colors } from "@/src/theme";

export default function TeamDeskScreen() {
  const { user, loading, logout } = useAuth();
  const [error, setError] = useState("");
  if (loading) return <View style={styles.center}><Text style={styles.body}>Loading your account…</Text></View>;
  if (!user || !user.roles.some((role) => role === "coordinator" || role === "super_admin")) return <Redirect href="/" />;

  async function signOut() {
    setError("");
    try {
      await logout();
      router.replace("/");
    } catch {
      setError("We couldn't sign you out. Please try again.");
    }
  }

  return (
    <View style={styles.center}>
      <Text style={styles.title}>The team desk is on the website</Text>
      <Text style={styles.body}>Use the Mehflix website to manage plans and bookings.</Text>
      <Pressable
        accessibilityRole="link"
        style={styles.primary}
        onPress={() => void Linking.openURL(process.env.EXPO_PUBLIC_WEB_URL ?? "https://mehflix.pk")}
      >
        <Text style={styles.primaryText}>Open Mehflix website</Text>
      </Pressable>
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      <Pressable accessibilityRole="button" style={styles.secondary} onPress={() => void signOut()}>
        <Text style={styles.secondaryText}>Sign out</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper, padding: 24 },
  title: { color: colors.navy, fontSize: 24, fontWeight: "800", textAlign: "center" },
  body: { color: colors.muted, marginTop: 10, marginBottom: 18, textAlign: "center" },
  primary: { minHeight: 52, borderRadius: 12, backgroundColor: colors.red, alignItems: "center", justifyContent: "center", paddingHorizontal: 18 },
  primaryText: { color: colors.white, fontWeight: "800" },
  secondary: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.navy, alignItems: "center", justifyContent: "center", marginTop: 10, paddingHorizontal: 18 },
  secondaryText: { color: colors.navy, fontWeight: "800" },
  error: { color: colors.red, lineHeight: 21, marginTop: 10 },
});
