import { useEffect, useState } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import * as Notifications from "expo-notifications";

import { MobileApiError } from "@/src/api";
import { PushNotificationSetupError, registerPushDevice } from "@/src/push";
import { colors } from "@/src/theme";

type Props = { userId: string };

function friendlyError(error: unknown) {
  if (error instanceof MobileApiError) return error.message;
  if (error instanceof PushNotificationSetupError) return error.message;
  return "We couldn't enable push notifications. Check your device permission and EAS build, then try again.";
}

export default function PushNotificationSettings({ userId }: Props) {
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    void Notifications.getPermissionsAsync().then(async (permission) => {
      if (!active || permission.status !== "granted") return;
      try {
        await registerPushDevice();
        if (active) setEnabled(true);
      } catch (err) {
        if (active) setError(friendlyError(err));
      }
    }).catch((err: unknown) => {
      if (active) setError(friendlyError(err));
    });
    return () => { active = false; };
  }, [userId]);

  async function enable() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await registerPushDevice(true);
      setEnabled(true);
      setMessage("Push notifications are enabled.");
    } catch (err) {
      const permission = await Notifications.getPermissionsAsync();
      if (permission.status !== "granted" && permission.canAskAgain === false) {
        try {
          await Linking.openSettings();
          setError("Allow Mehflix notifications in your device settings, then return here.");
        } catch {
          setError("Allow Mehflix notifications in your device settings, then try again.");
        }
      } else {
        setError(friendlyError(err));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.copy}>
        <Text style={styles.title}>Plan updates</Text>
        <Text style={styles.body}>Get a push notification when your proposal, team messages, booking amount, event manager or completion status changes.</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        disabled={busy || enabled}
        style={[styles.button, (busy || enabled) && styles.disabled]}
        onPress={() => void enable()}
      >
        <Text style={styles.buttonText}>{busy ? "Enabling…" : enabled ? "Push notifications enabled" : "Enable push notifications"}</Text>
      </Pressable>
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      {message ? <Text style={styles.success}>{message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 14, padding: 14, gap: 10, marginBottom: 8 },
  copy: { gap: 4 },
  title: { color: colors.navy, fontWeight: "800", fontSize: 16 },
  body: { color: colors.muted, lineHeight: 20 },
  button: { minHeight: 46, justifyContent: "center", alignItems: "center", backgroundColor: colors.navy, borderRadius: 10, paddingHorizontal: 10 },
  buttonText: { color: colors.white, fontWeight: "800", textAlign: "center" },
  disabled: { opacity: 0.6 },
  error: { color: colors.red, lineHeight: 20 },
  success: { color: colors.success, fontWeight: "700" },
});
