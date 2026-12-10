import { Stack } from 'expo-router';
import { AuthProvider } from '@/src/auth';
import { PlanProvider } from '@/src/plan';
import PushNotificationRouter from '@/components/PushNotificationRouter';

export {
  ErrorBoundary,
} from 'expo-router';

export default function RootLayout() {
  return (
    <AuthProvider>
      <PlanProvider>
        <PushNotificationRouter />
        <Stack>
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="(vendor)" options={{ headerShown: false }} />
          <Stack.Screen name="sign-in" options={{ title: "Sign in", presentation: "modal" }} />
          <Stack.Screen name="team" options={{ title: "Mehflix team" }} />
          <Stack.Screen name="vendor/[slug]" options={{ title: "Vendor" }} />
          <Stack.Screen name="plan/[id]" options={{ title: "My plan" }} />
        </Stack>
      </PlanProvider>
    </AuthProvider>
  );
}
