import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { priceText } from "@mehflix/shared";

import { ChoiceModal, type ChoiceOption } from "@/components/ChoiceModal";
import { MobileApiError } from "@/src/api";
import {
  getCategories,
  getCities,
  getEventTypes,
  searchVendors,
  type Category,
  type City,
  type EventType,
  type PublicVendor,
  type VendorSearch,
} from "@/src/marketplace";
import { colors } from "@/src/theme";

type Picker = "city" | "category" | "eventType" | "sort" | null;

function minorUnits(value: string): number | undefined {
  if (!value.trim()) return undefined;
  const match = value.trim().match(/^(\d+)(?:\.(\d{1,2}))?$/);
  if (!match) return undefined;
  const amount = BigInt(match[1]) * 100n + BigInt((match[2] ?? "").padEnd(2, "0"));
  return amount <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(amount) : undefined;
}

function userFacingError(error: unknown) {
  return error instanceof MobileApiError ? error.message : "We couldn't load this. Pull to try again.";
}

export default function ExploreScreen() {
  const [vendors, setVendors] = useState<PublicVendor[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [eventTypes, setEventTypes] = useState<EventType[]>([]);
  const [filters, setFilters] = useState<VendorSearch>({ page: 1, pageSize: 30, sort: "recommended" });
  const [query, setQuery] = useState("");
  const [date, setDate] = useState("");
  const [guests, setGuests] = useState("");
  const [budgetMin, setBudgetMin] = useState("");
  const [budgetMax, setBudgetMax] = useState("");
  const [minRating, setMinRating] = useState("");
  const [picker, setPicker] = useState<Picker>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [filterError, setFilterError] = useState("");

  async function load(nextFilters = filters, pullToRefresh = false) {
    setError("");
    if (pullToRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const result = await searchVendors(nextFilters);
      setVendors(result.data);
    } catch (err) {
      setError(userFacingError(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    void load();
    void Promise.all([getCities(), getCategories(), getEventTypes()])
      .then(([nextCities, nextCategories, nextTypes]) => {
        setCities(nextCities);
        setCategories(nextCategories);
        setEventTypes(nextTypes);
        setFilterError("");
      })
      .catch((err: unknown) => setFilterError(userFacingError(err)));
  }, []);

  function applyFilters(patch: Partial<VendorSearch>) {
    const next = { ...filters, ...patch, page: 1 };
    setFilters(next);
    void load(next);
  }

  function submitFilters() {
    const guestNumber = guests.trim() ? Number(guests) : undefined;
    const minimum = minorUnits(budgetMin);
    const maximum = minorUnits(budgetMax);
    const rating = minRating.trim() ? Number(minRating) : undefined;
    const dateValue = date.trim() || undefined;
    const patch: Partial<VendorSearch> = { q: query.trim() || undefined };

    if (guests.trim() && (!Number.isInteger(guestNumber) || (guestNumber ?? 0) < 1 || (guestNumber ?? 0) > 100_000)) {
      setError("Enter a guest count from 1 to 100,000.");
      return;
    }
    if ((budgetMin.trim() && minimum === undefined) || (budgetMax.trim() && maximum === undefined)) {
      setError("Enter a valid budget in PKR.");
      return;
    }
    if (minimum !== undefined && maximum !== undefined && minimum > maximum) {
      setError("Maximum budget must be at least the minimum budget.");
      return;
    }
    if (minRating.trim() && (!Number.isFinite(rating) || (rating ?? 0) < 0 || (rating ?? 0) > 5)) {
      setError("Choose a rating from 0 to 5.");
      return;
    }
    if (dateValue && !/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) {
      setError("Enter the date as YYYY-MM-DD.");
      return;
    }

    patch.guests = guestNumber;
    patch.budgetMinMinor = minimum;
    patch.budgetMaxMinor = maximum;
    patch.minRating = rating;
    patch.date = dateValue;
    applyFilters(patch);
  }

  function choose(option: ChoiceOption) {
    setPicker(null);
    if (picker === "city") applyFilters({ city: option.value || undefined });
    else if (picker === "category") applyFilters({ category: option.value || undefined });
    else if (picker === "eventType") applyFilters({ eventType: option.value || undefined });
    else if (picker === "sort") applyFilters({ sort: option.value as VendorSearch["sort"] });
  }

  const options: ChoiceOption[] = picker === "city"
    ? [{ label: "Any city", value: "" }, ...cities.map((city) => ({ label: city.name, value: city.slug }))]
    : picker === "category"
      ? [{ label: "All categories", value: "" }, ...categories.map((category) => ({ label: category.name, value: category.slug }))]
      : picker === "eventType"
        ? [{ label: "Any event", value: "" }, ...eventTypes.map((type) => ({ label: type.name, value: type.code }))]
        : [
          { label: "Recommended", value: "recommended" },
          { label: "Top rated", value: "rating" },
          { label: "Newest", value: "newest" },
        ];
  const pickerTitle = picker === "city" ? "Choose a city" : picker === "category" ? "Choose a category" : picker === "eventType" ? "Choose an event type" : "Sort vendors";
  const selectedType = eventTypes.find((type) => type.code === filters.eventType);

  return (
    <>
      <FlatList
        style={styles.container}
        data={vendors}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(filters, true)} />}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View>
            <TextInput
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={submitFilters}
              placeholder="Search vendors"
              placeholderTextColor={colors.muted}
              style={styles.search}
              returnKeyType="search"
              accessibilityLabel="Search vendors"
            />
            {filterError ? <Text style={styles.filterError}>{filterError}</Text> : null}
            <Text style={styles.sectionTitle}>What are you planning?</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {eventTypes.map((type) => (
                <Pressable
                  key={type.code}
                  accessibilityRole="button"
                  accessibilityState={{ selected: filters.eventType === type.code }}
                  style={[styles.chip, filters.eventType === type.code && styles.chipSelected]}
                  onPress={() => applyFilters({ eventType: filters.eventType === type.code ? undefined : type.code })}
                >
                  <Text style={[styles.chipText, filters.eventType === type.code && styles.chipSelectedText]}>{type.name}</Text>
                </Pressable>
              ))}
            </ScrollView>

            <View style={styles.filterRow}>
              <Pressable style={styles.filterButton} accessibilityRole="button" onPress={() => setPicker("city")}>
                <Text style={styles.filterText}>{cities.find((city) => city.slug === filters.city)?.name ?? "Any city"}</Text>
              </Pressable>
              <Pressable style={styles.filterButton} accessibilityRole="button" onPress={() => setPicker("category")}>
                <Text style={styles.filterText}>{categories.find((category) => category.slug === filters.category)?.name ?? "All categories"}</Text>
              </Pressable>
              <Pressable style={styles.filterButton} accessibilityRole="button" onPress={() => setPicker("sort")}>
                <Text style={styles.filterText}>{filters.sort === "rating" ? "Top rated" : filters.sort === "newest" ? "Newest" : "Recommended"}</Text>
              </Pressable>
            </View>
            {selectedType ? <Text style={styles.suggested}>Suggested for {selectedType.name}: {selectedType.suggestedCategories.map((slug) => categories.find((category) => category.slug === slug)?.name ?? slug).join(", ")}</Text> : null}
            <View style={styles.advancedFilters}>
              <Text style={styles.filterHeading}>More filters</Text>
              <TextInput value={date} onChangeText={setDate} style={styles.filterInput} placeholder="Date (YYYY-MM-DD)" placeholderTextColor={colors.muted} accessibilityLabel="Event date filter in Pakistan time" />
              <View style={styles.filterRow}>
                <TextInput value={guests} onChangeText={setGuests} style={[styles.filterInput, styles.half]} placeholder="Guests" keyboardType="number-pad" accessibilityLabel="Minimum guest capacity" />
                <TextInput value={minRating} onChangeText={setMinRating} style={[styles.filterInput, styles.half]} placeholder="Min rating (0–5)" keyboardType="decimal-pad" accessibilityLabel="Minimum rating" />
              </View>
              <View style={styles.filterRow}>
                <TextInput value={budgetMin} onChangeText={setBudgetMin} style={[styles.filterInput, styles.half]} placeholder="Budget from PKR" keyboardType="decimal-pad" accessibilityLabel="Minimum budget in Pakistani rupees" />
                <TextInput value={budgetMax} onChangeText={setBudgetMax} style={[styles.filterInput, styles.half]} placeholder="Budget up to PKR" keyboardType="decimal-pad" accessibilityLabel="Maximum budget in Pakistani rupees" />
              </View>
              <Pressable accessibilityRole="button" style={styles.applyButton} onPress={submitFilters}>
                <Text style={styles.applyText}>Apply filters</Text>
              </Pressable>
            </View>
            <Text style={styles.sectionTitle}>Vendors for your event</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable style={styles.card} accessibilityRole="button" onPress={() => router.push(`/vendor/${item.slug}`)}>
            <View style={styles.cardHeader}>
              <Text style={styles.name}>{item.businessName}</Text>
              {item.trustTier === "trusted" || item.trustTier === "verified" ? <Text style={styles.badge}>Verified</Text> : null}
            </View>
            <Text style={styles.meta}>{item.category.name} · {item.city.name}</Text>
            <Text style={styles.price}>{priceText(item.priceDisplay, item.category.slug)}</Text>
            {item.ratingAvg > 0 ? <Text style={styles.rating}>{item.ratingAvg.toFixed(1)} · {item.ratingCount} reviews</Text> : null}
          </Pressable>
        )}
        ListEmptyComponent={
          loading ? <ActivityIndicator size="large" color={colors.red} style={styles.spinner} /> :
            error ? <Pressable accessibilityRole="button" onPress={() => void load(filters)}><Text style={styles.error}>{error} Tap to retry.</Text></Pressable> :
              <Text style={styles.empty}>No vendors found. Try changing your filters.</Text>
        }
        ListFooterComponent={loading && vendors.length > 0 ? <ActivityIndicator color={colors.red} style={styles.spinner} /> : undefined}
      />
      <ChoiceModal
        visible={picker !== null}
        title={pickerTitle}
        options={options}
        onChoose={choose}
        onClose={() => setPicker(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  list: { padding: 16, paddingTop: 8, gap: 12 },
  search: { marginBottom: 8, minHeight: 48, borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.white, paddingHorizontal: 14, color: colors.navy },
  sectionTitle: { color: colors.navy, fontSize: 20, fontWeight: "800", marginTop: 12, marginBottom: 8 },
  chips: { gap: 8, paddingVertical: 4 },
  chip: { minHeight: 44, justifyContent: "center", borderWidth: 1, borderColor: colors.line, borderRadius: 999, backgroundColor: colors.white, paddingHorizontal: 14 },
  chipSelected: { backgroundColor: colors.navy, borderColor: colors.navy },
  chipText: { color: colors.navy, fontWeight: "700" },
  chipSelectedText: { color: colors.white },
  filterRow: { flexDirection: "row", gap: 8, marginTop: 8 },
  filterButton: { flex: 1, minHeight: 44, justifyContent: "center", borderWidth: 1, borderColor: colors.line, borderRadius: 10, backgroundColor: colors.white, paddingHorizontal: 10 },
  filterText: { color: colors.navy, fontWeight: "700", fontSize: 12 },
  suggested: { color: colors.muted, marginTop: 8, lineHeight: 18 },
  advancedFilters: { marginTop: 12, borderWidth: 1, borderColor: colors.line, borderRadius: 14, backgroundColor: colors.white, padding: 12 },
  filterHeading: { color: colors.navy, fontWeight: "800", marginBottom: 4 },
  filterInput: { flex: 1, minHeight: 44, borderWidth: 1, borderColor: colors.line, borderRadius: 10, backgroundColor: colors.paper, paddingHorizontal: 10, color: colors.navy, marginTop: 8 },
  half: { minWidth: 0 },
  applyButton: { minHeight: 44, justifyContent: "center", alignItems: "center", backgroundColor: colors.red, borderRadius: 10, marginTop: 10 },
  applyText: { color: colors.white, fontWeight: "800" },
  card: { borderWidth: 1, borderColor: colors.line, borderRadius: 16, backgroundColor: colors.white, padding: 16, gap: 6 },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  name: { flex: 1, color: colors.navy, fontSize: 18, fontWeight: "800" },
  badge: { borderRadius: 999, backgroundColor: "#e5f2ec", color: colors.success, paddingHorizontal: 9, paddingVertical: 4, fontSize: 12, fontWeight: "800" },
  meta: { color: colors.muted, fontSize: 13 },
  price: { color: colors.red, fontSize: 15, fontWeight: "800" },
  rating: { color: colors.muted, fontSize: 12 },
  empty: { textAlign: "center", color: colors.muted, marginTop: 32, lineHeight: 21 },
  error: { margin: 16, color: colors.red, textAlign: "center" },
  filterError: { color: colors.red, marginVertical: 6 },
  spinner: { marginTop: 30, marginBottom: 30 },
});
