import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Redirect } from "expo-router";

import { useAuth } from "@/src/auth";
import { colors } from "@/src/theme";

export default function EntryScreen() {
  const { user, loading } = useAuth();
  if (loading) {
    return <View style={styles.center}><ActivityIndicator color={colors.red} /></View>;
  }
  if (user?.roles.some((role) => role === "coordinator" || role === "super_admin")) return <Redirect href="/team" />;
  if (user?.roles.includes("vendor")) return <Redirect href="/(vendor)" />;
  return <Redirect href="/(tabs)" />;
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper },
});
