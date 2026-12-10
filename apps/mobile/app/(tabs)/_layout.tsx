import { Tabs } from 'expo-router';
import { colors } from '@/src/theme';
import { usePlan } from '@/src/plan';

export default function TabLayout() {
  const { draft } = usePlan();
  const planCount = draft?.items.length ?? 0;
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
