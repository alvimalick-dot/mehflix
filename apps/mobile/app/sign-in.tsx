import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { apiLoginSchema, apiRegisterSchema } from "@mehflix/shared";

import { useAuth, type AuthUser } from "@/src/auth";
import { MobileApiError } from "@/src/api";
import { colors } from "@/src/theme";

export default function SignInScreen() {
  const { login, register } = useAuth();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<"customer" | "vendor">("customer");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError("");
    let action: () => Promise<AuthUser>;
    if (mode === "login") {
      const parsed = apiLoginSchema.safeParse({ email: email.trim(), password });
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? "Check your details and try again.");
        return;
      }
      action = () => login(parsed.data.email, parsed.data.password);
    } else {
      const parsed = apiRegisterSchema.safeParse({ email: email.trim(), password, displayName: displayName.trim(), role });
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? "Check your details and try again.");
        return;
      }
      action = () => register(parsed.data);
    }
    setBusy(true);
    try {
      const signedInUser = await action();
      if (signedInUser.roles.some((item) => item === "coordinator" || item === "super_admin")) router.replace("/team");
      else if (signedInUser.roles.includes("vendor")) router.replace("/(vendor)");
      else if (next === "send-plan") router.replace({ pathname: "/(tabs)/plan", params: { confirm: "1" } });
      else router.replace("/(tabs)");
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>{mode === "login" ? "Welcome back" : "Create account"}</Text>
      <View style={styles.segment}>
        <Pressable style={[styles.segmentButton, mode === "login" && styles.segmentActive]} onPress={() => setMode("login")}><Text style={[styles.segmentText, mode === "login" && styles.segmentTextActive]}>Log in</Text></Pressable>
        <Pressable style={[styles.segmentButton, mode === "register" && styles.segmentActive]} onPress={() => setMode("register")}><Text style={[styles.segmentText, mode === "register" && styles.segmentTextActive]}>Create account</Text></Pressable>
      </View>
      {mode === "register" ? (
        <>
          <Text style={styles.label}>Name</Text>
          <TextInput value={displayName} onChangeText={setDisplayName} style={styles.input} />
          <View style={styles.segment}>
            <Pressable style={[styles.segmentButton, role === "customer" && styles.segmentActive]} onPress={() => setRole("customer")}><Text style={[styles.segmentText, role === "customer" && styles.segmentTextActive]}>Planning an event</Text></Pressable>
            <Pressable style={[styles.segmentButton, role === "vendor" && styles.segmentActive]} onPress={() => setRole("vendor")}><Text style={[styles.segmentText, role === "vendor" && styles.segmentTextActive]}>Supplying events</Text></Pressable>
          </View>
        </>
      ) : null}
      <Text style={styles.label}>Email</Text>
      <TextInput value={email} onChangeText={setEmail} style={styles.input} keyboardType="email-address" autoCapitalize="none" />
      <Text style={styles.label}>Password</Text>
      <TextInput value={password} onChangeText={setPassword} style={styles.input} secureTextEntry />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable disabled={busy} style={[styles.primary, busy && styles.disabled]} onPress={() => void submit()}><Text style={styles.primaryText}>{busy ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}</Text></Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 20, paddingTop: 28 },
  title: { color: colors.navy, fontSize: 28, fontWeight: "800", marginBottom: 18 },
  segment: { flexDirection: "row", borderWidth: 1, borderColor: colors.line, borderRadius: 12, overflow: "hidden", marginBottom: 14 },
  segmentButton: { flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", backgroundColor: colors.white, paddingHorizontal: 6 },
  segmentActive: { backgroundColor: colors.navy },
  segmentText: { color: colors.navy, fontWeight: "700", fontSize: 12, textAlign: "center" },
  segmentTextActive: { color: colors.white },
  label: { color: colors.navy, fontWeight: "700", marginTop: 8, marginBottom: 6 },
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.line, borderRadius: 10, backgroundColor: colors.white, paddingHorizontal: 12, color: colors.navy },
  error: { color: colors.red, marginTop: 12 },
  primary: { minHeight: 52, borderRadius: 12, backgroundColor: colors.red, alignItems: "center", justifyContent: "center", marginTop: 18 },
  disabled: { opacity: 0.55 },
  primaryText: { color: colors.white, fontSize: 16, fontWeight: "800" },
});
