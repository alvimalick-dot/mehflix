import { ActivityIndicator, View } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import { colors } from '@/src/theme';
import { usePlan } from '@/src/plan';
import { useAuth } from '@/src/auth';

export default function TabLayout() {
  const { draft } = usePlan();
  const { user, loading } = useAuth();
  const planCount = draft?.items.length ?? 0;
  if (loading) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paper }}><ActivityIndicator color={colors.red} /></View>;
  if (user?.roles.some((role) => role === 'coordinator' || role === 'super_admin')) return <Redirect href="/team" />;
  if (user?.roles.includes('vendor')) return <Redirect href="/(vendor)" />;
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.red,
        headerStyle: { backgroundColor: colors.paper },
        headerTintColor: colors.navy,
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Explore',
        }}
      />
      <Tabs.Screen
        name="plan"
        options={{
          title: 'My plan',
          tabBarBadge: planCount > 0 ? planCount : undefined,
        }}
      />
      <Tabs.Screen
        name="plans"
        options={{
          title: 'My plans',
        }}
      />
      <Tabs.Screen
        name="notifications"
        options={{
          title: 'Notifications',
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: 'Account',
        }}
      />
    </Tabs>
  );
}
