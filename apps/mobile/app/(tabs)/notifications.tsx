import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { noticeCopy } from "@mehflix/shared";

import PushNotificationSettings from "@/components/PushNotificationSettings";
import { api, MobileApiError } from "@/src/api";
import { useAuth } from "@/src/auth";
import { colors } from "@/src/theme";

type ApiNotice = {
  id: string;
  type: string;
  payload: Record<string, unknown> | null;
  createdAt: string;
  readAt: string | null;
};

function dateLabel(value: string) {
  return new Date(value).toLocaleString("en-PK", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Karachi",
  });
}

export default function NotificationsScreen() {
  const { user, loading: authLoading } = useAuth();
  const [notices, setNotices] = useState<ApiNotice[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (pull = false) => {
    if (!user) {
      setNotices([]);
      setLoading(false);
      return;
    }
    if (pull) setRefreshing(true);
    setError("");
    try {
      const response = await api<{ data: ApiNotice[] } | ApiNotice[]>("/api/notifications?pageSize=50", { auth: true });
      setNotices(Array.isArray(response) ? response : response.data);
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : "We couldn't load notifications. Pull to try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => { void load(); }, [load]);

  async function markAllRead() {
    setBusy(true);
    setError("");
    try {
      await api("/api/notifications/read-all", { method: "POST", auth: true });
      setNotices((current) => current.map((notice) => ({ ...notice, readAt: notice.readAt ?? new Date().toISOString() })));
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : "We couldn't update notifications. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function openNotice(notice: ApiNotice) {
    if (!notice.readAt) {
      setBusy(true);
      try {
        await api(`/api/notifications/${encodeURIComponent(notice.id)}/read`, { method: "POST", auth: true });
        setNotices((current) => current.map((item) => item.id === notice.id ? { ...item, readAt: new Date().toISOString() } : item));
      } catch (err) {
        setError(err instanceof MobileApiError ? err.message : "We couldn't update this notification. Try again.");
        setBusy(false);
        return;
      }
      setBusy(false);
    }
    const planId = notice.payload?.planId;
    if (typeof planId === "string") router.push(`/plan/${planId}`);
  }

  if (authLoading || loading) return <View style={styles.center}><ActivityIndicator color={colors.red} /></View>;
  if (!user) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Sign in to see notifications</Text>
        <Pressable style={styles.primary} onPress={() => router.push("/sign-in")}><Text style={styles.primaryText}>Sign in</Text></Pressable>
      </View>
    );
  }

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.content}
      data={notices}
      keyExtractor={(notice) => notice.id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
      ListHeaderComponent={
        <View>
          <View style={styles.header}>
            <Text style={styles.title}>Notifications</Text>
            <Pressable disabled={busy || !notices.some((notice) => !notice.readAt)} onPress={() => void markAllRead()} style={styles.markAll}>
              <Text style={styles.markAllText}>Mark all read</Text>
            </Pressable>
          </View>
          <PushNotificationSettings userId={user.id} />
        </View>
      }
      ListEmptyComponent={error
        ? <Pressable onPress={() => void load()}><Text style={styles.error}>{error} Tap to retry.</Text></Pressable>
        : <Text style={styles.empty}>No notifications yet. We'll let you know when your plan changes.</Text>}
      renderItem={({ item }) => {
        const copy = noticeCopy(item.type);
        return (
          <Pressable
            style={[styles.card, !item.readAt && styles.unread]}
            accessibilityRole="button"
            accessibilityLabel={`${copy.title}${item.readAt ? "" : ", unread"}`}
            onPress={() => void openNotice(item)}
          >
            <View style={styles.cardHeader}>
              <Text style={styles.noticeTitle}>{copy.title}</Text>
              {!item.readAt ? <Text style={styles.unreadDot}>New</Text> : null}
            </View>
            {copy.body ? <Text style={styles.body}>{copy.body}</Text> : null}
            <Text style={styles.date}>{dateLabel(item.createdAt)}</Text>
          </Pressable>
        );
      }}
      ListFooterComponent={error ? <Text style={styles.error}>{error}</Text> : undefined}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 40, gap: 10 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper, padding: 24 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  title: { color: colors.navy, fontSize: 26, fontWeight: "800" },
  markAll: { minHeight: 44, justifyContent: "center", paddingHorizontal: 8 },
  markAllText: { color: colors.red, fontWeight: "700" },
  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 14, padding: 14 },
  unread: { borderColor: colors.navy },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  noticeTitle: { flex: 1, color: colors.navy, fontWeight: "800", fontSize: 16 },
  unreadDot: { color: colors.red, fontWeight: "800" },
  body: { color: colors.muted, marginTop: 6, lineHeight: 20 },
  date: { color: colors.muted, fontSize: 12, marginTop: 8 },
  empty: { color: colors.muted, textAlign: "center", lineHeight: 21, marginTop: 24 },
  error: { color: colors.red, textAlign: "center", marginTop: 12 },
  primary: { minHeight: 52, borderRadius: 12, backgroundColor: colors.red, justifyContent: "center", alignItems: "center", paddingHorizontal: 20 },
  primaryText: { color: colors.white, fontWeight: "800" },
});
