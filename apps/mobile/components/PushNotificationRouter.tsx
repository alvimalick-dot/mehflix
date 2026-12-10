import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const PLAN_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function PushNotificationRouter() {
  const lastHandled = useRef("");

  useEffect(() => {
    if (Platform.OS === "web") return;
    const handle = (response: Notifications.NotificationResponse) => {
      const identifier = response.notification.request.identifier;
      if (identifier && identifier === lastHandled.current) return;
      const planId = response.notification.request.content.data?.planId;
      if (typeof planId !== "string" || !PLAN_ID_PATTERN.test(planId)) return;
      lastHandled.current = identifier;
      router.push(`/plan/${planId}`);
      void Notifications.clearLastNotificationResponseAsync();
    };

    const subscription = Notifications.addNotificationResponseReceivedListener(handle);
    void Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response) handle(response);
    }).catch((error: unknown) => console.warn("Could not read the last notification response.", error));
    return () => subscription.remove();
  }, []);

  return null;
}
