import { Stack } from 'expo-router';
import { AuthProvider } from '@/src/auth';
import { PlanProvider } from '@/src/plan';

export {
  ErrorBoundary,
} from 'expo-router';

export default function RootLayout() {
  return (
    <AuthProvider>
      <PlanProvider>
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="sign-in" options={{ title: "Sign in", presentation: "modal" }} />
          <Stack.Screen name="vendor/[slug]" options={{ title: "Vendor" }} />
          <Stack.Screen name="plan/[id]" options={{ title: "My plan" }} />
        </Stack>
      </PlanProvider>
    </AuthProvider>
  );
}
