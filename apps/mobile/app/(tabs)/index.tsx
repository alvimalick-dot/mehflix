import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";

import { api, MobileApiError } from "@/src/api";
import { colors } from "@/src/theme";

type Vendor = {
  id: string;
  slug: string;
  businessName: string;
  ratingAvg?: number;
  trustTier?: string;
  city?: { name?: string };
  category?: { name?: string };
  priceDisplay?: { mode: string; from: string | null; to: string | null; unit: string | null } | null;
};

function priceText(vendor: Vendor) {
  const category = vendor.category?.name?.toLowerCase() ?? "";
  if (category.includes("venue") && vendor.priceDisplay?.from) {
    return `From PKR ${(Number(vendor.priceDisplay.from) / 100).toLocaleString("en-PK")} (venue only)`;
  }
  if (category.includes("catering") && vendor.priceDisplay?.from) {
    const from = Number(vendor.priceDisplay.from) / 100;
    const to = vendor.priceDisplay.to ? Number(vendor.priceDisplay.to) / 100 : null;
    return to ? `PKR ${from.toLocaleString("en-PK")} – ${to.toLocaleString("en-PK")} per head` : `From PKR ${from.toLocaleString("en-PK")}`;
  }
  return "Priced by our team";
}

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
      if (query) params.set("search", query);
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
      {loading ? <ActivityIndicator size="large" color={colors.plum} style={{ marginTop: 40 }} /> : error ? (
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
              <Text style={styles.price}>{priceText(item)}</Text>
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
  container: { flex: 1, backgroundColor: colors.cream },
  search: { margin: 16, marginBottom: 8, minHeight: 48, borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.white, paddingHorizontal: 14, color: colors.ink },
  list: { padding: 16, paddingTop: 8, gap: 12 },
  card: { borderWidth: 1, borderColor: colors.line, borderRadius: 16, backgroundColor: colors.white, padding: 16, gap: 6 },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  name: { flex: 1, color: colors.ink, fontSize: 18, fontWeight: "800" },
  badge: { borderRadius: 999, backgroundColor: "#E5F2EC", color: colors.success, paddingHorizontal: 9, paddingVertical: 4, fontSize: 12, fontWeight: "800" },
  meta: { color: colors.muted, fontSize: 13 },
  price: { color: colors.plum, fontSize: 15, fontWeight: "800" },
  rating: { color: colors.muted, fontSize: 12 },
  empty: { textAlign: "center", color: colors.muted, marginTop: 32 },
  error: { margin: 16, color: colors.danger, textAlign: "center" },
});
