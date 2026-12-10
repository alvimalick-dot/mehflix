import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, router } from "expo-router";

import { api, MobileApiError } from "@/src/api";
import { usePlan } from "@/src/plan";
import { colors } from "@/src/theme";

type Package = { id: string; name: string; description?: string | null; pricingMode?: string; priceAmount?: string | null };
type Vendor = {
  id: string;
  slug: string;
  businessName: string;
  description?: string | null;
  ratingAvg?: number;
  ratingCount?: number;
  trustTier?: string;
  city?: { name?: string };
  category?: { name?: string; slug?: string };
  fields?: Record<string, unknown>;
  packages?: Package[];
};

export default function VendorDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { addItem, items } = usePlan();
  const [vendor, setVendor] = useState<Vendor | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!slug) return;
    void api<Vendor>(`/api/vendors/${encodeURIComponent(slug)}`)
      .then(setVendor)
      .catch((err) => setError(err instanceof MobileApiError ? err.message : "Could not load this vendor."))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) return <View style={styles.center}><ActivityIndicator color={colors.plum} /></View>;
  if (error || !vendor) return <View style={styles.center}><Text style={styles.error}>{error || "Vendor not found."}</Text></View>;

  const inPlan = items.some((item) => item.vendorId === vendor.id);
  function add() {
    addItem({ vendorId: vendor!.id, vendorName: vendor!.businessName });
    setAdded(true);
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>{vendor.businessName}</Text>
      <Text style={styles.meta}>{vendor.category?.name ?? "Vendor"} · {vendor.city?.name ?? "Pakistan"}{vendor.trustTier ? ` · ${vendor.trustTier}` : ""}</Text>
      {vendor.ratingAvg ? <Text style={styles.rating}>{vendor.ratingAvg.toFixed(1)} · {vendor.ratingCount ?? 0} reviews</Text> : null}
      {vendor.description ? <Text style={styles.description}>{vendor.description}</Text> : null}

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>What they offer</Text>
        {(vendor.packages ?? []).length === 0 ? <Text style={styles.muted}>Package details will appear here when available.</Text> : (vendor.packages ?? []).map((item) => (
          <View key={item.id} style={styles.package}>
            <Text style={styles.packageName}>{item.name}</Text>
            {item.description ? <Text style={styles.muted}>{item.description}</Text> : null}
            <Text style={styles.price}>{vendor.category?.slug === "catering" || vendor.category?.slug === "venues" ? "Package price" : "Priced by Mehflix team"}</Text>
          </View>
        ))}
      </View>

      {Object.keys(vendor.fields ?? {}).length > 0 ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Details</Text>
          {Object.entries(vendor.fields ?? {}).slice(0, 8).map(([key, value]) => (
            <Text key={key} style={styles.detail}>{key.replaceAll("_", " ")}: {String(value)}</Text>
          ))}
        </View>
      ) : null}

      <Pressable style={[styles.primary, (inPlan || added) && styles.disabled]} disabled={inPlan || added} onPress={add}>
        <Text style={styles.primaryText}>{inPlan || added ? "Added to your plan" : "Add to my plan"}</Text>
      </Pressable>
      {(inPlan || added) ? <Pressable style={styles.secondary} onPress={() => router.push("/(tabs)/two")}><Text style={styles.secondaryText}>View my plan</Text></Pressable> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.cream },
  content: { padding: 16, paddingBottom: 40 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.cream, padding: 20 },
  title: { color: colors.plum, fontSize: 28, fontWeight: "800" },
  meta: { color: colors.muted, marginTop: 6 },
  rating: { color: colors.ink, marginTop: 8, fontWeight: "700" },
  description: { color: colors.ink, lineHeight: 22, marginTop: 12 },
  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 16, marginTop: 16 },
  sectionTitle: { color: colors.ink, fontSize: 18, fontWeight: "800", marginBottom: 8 },
  package: { borderTopWidth: 1, borderTopColor: colors.line, paddingVertical: 12 },
  packageName: { color: colors.ink, fontWeight: "800" },
  muted: { color: colors.muted, marginTop: 4 },
  price: { color: colors.plum, marginTop: 6, fontWeight: "800" },
  detail: { color: colors.ink, marginTop: 5, textTransform: "capitalize" },
  primary: { minHeight: 52, borderRadius: 12, backgroundColor: colors.plum, alignItems: "center", justifyContent: "center", marginTop: 16 },
  disabled: { opacity: 0.55 },
  primaryText: { color: colors.white, fontWeight: "800", fontSize: 16 },
  secondary: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.plum, alignItems: "center", justifyContent: "center", marginTop: 10 },
  secondaryText: { color: colors.plum, fontWeight: "800" },
  error: { color: colors.danger, textAlign: "center" },
});
