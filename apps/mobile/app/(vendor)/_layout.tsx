import { ActivityIndicator, View } from "react-native";
import { Redirect, Tabs } from "expo-router";

import { useAuth } from "@/src/auth";
import { colors } from "@/src/theme";

export default function VendorTabs() {
  const { user, loading } = useAuth();
  if (loading) return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper }}><ActivityIndicator color={colors.red} /></View>;
  if (!user?.roles.includes("vendor") || user.roles.some((role) => role === "coordinator" || role === "super_admin")) {
    return <Redirect href="/" />;
  }

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.red,
        headerStyle: { backgroundColor: colors.paper },
        headerTintColor: colors.navy,
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Dashboard" }} />
      <Tabs.Screen name="requests" options={{ title: "Requests" }} />
      <Tabs.Screen name="bookings" options={{ title: "Bookings" }} />
      <Tabs.Screen name="calendar" options={{ title: "Calendar" }} />
      <Tabs.Screen name="notifications" options={{ href: null, title: "Notifications" }} />
      <Tabs.Screen name="account" options={{ title: "Account" }} />
    </Tabs>
  );
}
