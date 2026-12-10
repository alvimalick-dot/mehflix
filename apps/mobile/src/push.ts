import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import {
  notificationDeviceRegistrationSchema,
  notificationDeviceRemovalSchema,
} from "@mehflix/shared";

import { api } from "@/src/api";

const TOKEN_KEY = "mehflix_push_token";

export class PushNotificationSetupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PushNotificationSetupError";
  }
}

export async function registerPushDevice(requestPermission = false): Promise<void> {
  const platform = Platform.OS;
  if (platform !== "ios" && platform !== "android") {
    throw new PushNotificationSetupError("Push notifications are available in the iOS and Android apps.");
  }

  let permission = await Notifications.getPermissionsAsync();
  if (permission.status !== "granted" && requestPermission) {
    permission = await Notifications.requestPermissionsAsync();
  }
  if (permission.status !== "granted") {
    throw new PushNotificationSetupError("Allow notifications in your device settings to receive Mehflix updates.");
  }

  if (platform === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "Mehflix updates",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID
    ?? Constants.easConfig?.projectId
    ?? Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) {
    throw new PushNotificationSetupError("Push notifications are not configured. Set EXPO_PUBLIC_EAS_PROJECT_ID and rebuild the app.");
  }

  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  const parsed = notificationDeviceRegistrationSchema.safeParse({ token, platform });
  if (!parsed.success) {
    throw new PushNotificationSetupError(parsed.error.issues[0]?.message ?? "The device returned an invalid push token.");
  }
  const previousToken = await AsyncStorage.getItem(TOKEN_KEY);
  await api("/api/notifications/devices", {
    method: "POST",
    auth: true,
    body: parsed.data,
  });
  if (previousToken && previousToken !== token) {
    const previous = notificationDeviceRemovalSchema.safeParse({ token: previousToken });
    if (previous.success) {
      await api("/api/notifications/devices", {
        method: "DELETE",
        auth: true,
        body: previous.data,
      });
    }
  }
  await AsyncStorage.setItem(TOKEN_KEY, token);
}

export async function unregisterPushDevice(): Promise<void> {
  const token = await AsyncStorage.getItem(TOKEN_KEY);
  if (!token) return;
  const parsed = notificationDeviceRemovalSchema.safeParse({ token });
  if (!parsed.success) {
    await AsyncStorage.removeItem(TOKEN_KEY);
    return;
  }
  await api("/api/notifications/devices", {
    method: "DELETE",
    auth: true,
    body: parsed.data,
  });
  await AsyncStorage.removeItem(TOKEN_KEY);
}
