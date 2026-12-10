import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { priceText, type PriceDisplay } from "@mehflix/shared";

import { api, MobileApiError } from "@/src/api";
import { colors } from "@/src/theme";

type Vendor = {
  id: string;
  slug: string;
  businessName: string;
  ratingAvg?: number;
  trustTier?: string;
  city?: { name?: string };
  category?: { name?: string; slug?: string };
  priceDisplay?: PriceDisplay | null;
};

export default function ExploreScreen() {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  async function load(query = "") {
    setError("");
    try {
      const params = new URLSearchParams({ page: "1", pageSize: "30" });
      if (query) params.set("q", query);
      const data = await api<{ data?: Vendor[] } | Vendor[]>(`/api/vendors?${params}`);
      setVendors(Array.isArray(data) ? data : data.data ?? []);
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : "Could not load vendors.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => { void load(); }, []);

  return (
    <View style={styles.container}>
      <TextInput value={search} onChangeText={setSearch} onSubmitEditing={() => void load(search)} placeholder="Search vendors" placeholderTextColor={colors.muted} style={styles.search} returnKeyType="search" />
      {loading ?       <ActivityIndicator size="large" color={colors.red} style={{ marginTop: 40 }} /> : error ? (
        <Pressable onPress={() => void load(search)}><Text style={styles.error}>{error}</Text></Pressable>
      ) : (
        <FlatList
          data={vendors}
          keyExtractor={(item) => item.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(search); }} />}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <Pressable style={styles.card} onPress={() => router.push(`/vendor/${item.slug}`)}>
              <View style={styles.cardHeader}>
                <Text style={styles.name}>{item.businessName}</Text>
                {item.trustTier === "trusted" || item.trustTier === "verified" ? <Text style={styles.badge}>Verified</Text> : null}
              </View>
              <Text style={styles.meta}>{item.category?.name ?? "Vendor"} · {item.city?.name ?? "Pakistan"}</Text>
              <Text style={styles.price}>{priceText(item.priceDisplay, item.category?.slug ?? "")}</Text>
              {item.ratingAvg ? <Text style={styles.rating}>{item.ratingAvg.toFixed(1)} rating</Text> : null}
            </Pressable>
          )}
          ListEmptyComponent={<Text style={styles.empty}>No vendors found.</Text>}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  search: { margin: 16, marginBottom: 8, minHeight: 48, borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.white, paddingHorizontal: 14, color: colors.navy },
  list: { padding: 16, paddingTop: 8, gap: 12 },
  card: { borderWidth: 1, borderColor: colors.line, borderRadius: 16, backgroundColor: colors.white, padding: 16, gap: 6 },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  name: { flex: 1, color: colors.navy, fontSize: 18, fontWeight: "800" },
  badge: { borderRadius: 999, backgroundColor: "#E5F2EC", color: colors.success, paddingHorizontal: 9, paddingVertical: 4, fontSize: 12, fontWeight: "800" },
  meta: { color: colors.muted, fontSize: 13 },
  price: { color: colors.red, fontSize: 15, fontWeight: "800" },
  rating: { color: colors.muted, fontSize: 12 },
  empty: { textAlign: "center", color: colors.muted, marginTop: 32 },
  error: { margin: 16, color: colors.red, textAlign: "center" },
});
