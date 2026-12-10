import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { customerPrice, planItemInputSchema, priceText, type PriceDisplay } from "@mehflix/shared";

import { ChoiceModal, type ChoiceOption } from "@/components/ChoiceModal";
import { api, MobileApiError } from "@/src/api";
import {
  getVendor,
  getVendorCalendar,
  getVendorReviews,
  publicMediaUrl,
  type PublicVendor,
  type VendorReview,
} from "@/src/marketplace";
import { usePlan } from "@/src/plan";
import { colors } from "@/src/theme";

type Picker = "package" | "session" | null;
type CalendarResult = { month: string; busyDays: string[] };

function pktMonth(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi", year: "numeric", month: "2-digit" }).formatToParts(date);
  return `${parts.find((part) => part.type === "year")?.value}-${parts.find((part) => part.type === "month")?.value}`;
}

function shiftMonth(value: string, delta: number) {
  const [year, month] = value.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1 + delta, 1));
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, "0")}`;
}

function calendarTitle(value: string) {
  const [year, month] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-PK", { month: "long", year: "numeric", timeZone: "Asia/Karachi" })
    .format(new Date(Date.UTC(year, month - 1, 1, 12)));
}

const SAFE_FACT_LABELS: Record<string, string> = {
  capacity: "Capacity",
  max_guests: "Maximum guests",
  cuisine: "Cuisine",
  styles: "Styles",
  specialties: "Specialties",
  experience_years: "Years of experience",
  experience: "Experience",
  venue_type: "Venue type",
  performer_type: "Performer",
  genre: "Genre",
  equipment: "Equipment",
  services: "Services",
  setup: "Setup",
};

function facts(fields: Record<string, unknown> | undefined): [string, string][] {
  return Object.entries(fields ?? {}).reduce<[string, string][]>((result, [key, value]) => {
    if (!(key in SAFE_FACT_LABELS)) return result;
    if (!["string", "number", "boolean"].includes(typeof value) && !Array.isArray(value)) return result;
    const text = Array.isArray(value)
      ? value.filter((item) => typeof item === "string").join(", ")
      : String(value);
    if (text) result.push([SAFE_FACT_LABELS[key]!, text]);
    return result;
  }, []).slice(0, 8);
}

export default function VendorDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { addItem, draft, loading: draftLoading, error: draftError } = usePlan();
  const [vendor, setVendor] = useState<PublicVendor | null>(null);
  const [reviews, setReviews] = useState<VendorReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [month, setMonth] = useState(pktMonth());
  const [calendar, setCalendar] = useState<CalendarResult | null>(null);
  const [calendarError, setCalendarError] = useState("");
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [picker, setPicker] = useState<Picker>(null);
  const [selectedPackageId, setSelectedPackageId] = useState("");
  const [selectedSessionKey, setSelectedSessionKey] = useState("");
  const [itemNote, setItemNote] = useState("");
  const [addMessage, setAddMessage] = useState("");
  const [adding, setAdding] = useState(false);

  async function loadProfile(pull = false) {
    if (!slug) return;
    if (pull) setRefreshing(true);
    setError("");
    try {
      const loaded = await getVendor(slug);
      setVendor(loaded);
      try {
        setReviews(await getVendorReviews(loaded.id));
        setReviewError("");
      } catch {
        setReviewError("We couldn't load reviews. Tap to try again.");
      }
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : "We couldn't load this vendor. Pull to try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => { void loadProfile(); }, [slug]);

  useEffect(() => {
    if (!vendor) return;
    setCalendarLoading(true);
    setCalendarError("");
    void getVendorCalendar(vendor.slug, month)
      .then(setCalendar)
      .catch(() => setCalendarError("We couldn't load availability. Tap to try again."))
      .finally(() => setCalendarLoading(false));
  }, [vendor?.slug, month]);

  const currentSession = draft?.sessions.find((session) => session.key === selectedSessionKey);
  const activePackage = vendor?.packages.find((item) => item.id === selectedPackageId);
  const packageOptions: ChoiceOption[] = [
    { label: "No package", value: "" },
    ...(vendor?.packages ?? []).map((item) => ({ label: item.name, value: item.id })),
  ];
  const sessionOptions: ChoiceOption[] = [
    { label: "Any event day", value: "" },
    ...(draft?.sessions ?? []).map((session) => ({ label: `${session.name} · ${session.date}`, value: session.key })),
  ];
  const eventDates = useMemo(() => new Set(draft?.sessions.map((session) => session.date) ?? []), [draft?.sessions]);

  async function loadCalendar() {
    if (!vendor) return;
    setCalendarLoading(true);
    setCalendarError("");
    try {
      setCalendar(await getVendorCalendar(vendor.slug, month));
    } catch {
      setCalendarError("We couldn't load availability. Tap to try again.");
    } finally {
      setCalendarLoading(false);
    }
  }

  async function retryReviews() {
    if (!vendor) return;
    try {
      setReviews(await getVendorReviews(vendor.id));
      setReviewError("");
    } catch {
      setReviewError("We couldn't load reviews. Tap to try again.");
    }
  }

  async function add() {
    if (!vendor) return;
    setAdding(true);
    setAddMessage("");
    const parsed = planItemInputSchema.safeParse({
      vendorId: vendor.id,
      packageId: selectedPackageId || undefined,
      sessionKey: selectedSessionKey || undefined,
      notes: itemNote.trim() || undefined,
    });
    if (!parsed.success) {
      setAddMessage(parsed.error.issues[0]?.message ?? "Check your selections and try again.");
      setAdding(false);
      return;
    }
    const succeeded = await addItem({
      ...parsed.data,
      slug: vendor.slug,
      vendorName: vendor.businessName,
      categorySlug: vendor.category.slug,
      priceDisplay: vendor.priceDisplay ?? undefined,
    });
    if (succeeded) setAddMessage("Added to your plan.");
    setAdding(false);
  }

  if (loading) return <View style={styles.center}><ActivityIndicator color={colors.red} /></View>;
  if (error || !vendor) return <View style={styles.center}><Text style={styles.error}>{error || "Vendor not found."}</Text><Pressable onPress={() => void loadProfile()}><Text style={styles.link}>Try again</Text></Pressable></View>;

  const [yearValue, monthValue] = month.split("-").map(Number);
  const weekdayOffset = new Date(Date.UTC(yearValue, monthValue - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(yearValue, monthValue, 0)).getUTCDate();
  const busyDays = new Set(calendar?.busyDays ?? []);
  const categoryPrice = customerPrice(vendor.priceDisplay, vendor.category.slug);
  const factList = facts(vendor.fields);

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadProfile(true)} />}
      >
        <Text style={styles.title}>{vendor.businessName}</Text>
        <Text style={styles.meta}>{vendor.category.name} · {vendor.city.name}{vendor.trustTier ? ` · ${vendor.trustTier}` : ""}</Text>
        {vendor.ratingAvg > 0 ? <Text style={styles.rating} accessibilityLabel={`${vendor.ratingAvg.toFixed(1)} out of 5, ${vendor.ratingCount} reviews`}>★ {vendor.ratingAvg.toFixed(1)} · {vendor.ratingCount} reviews</Text> : <Text style={styles.muted}>Not rated yet</Text>}
        {vendor.description ? <Text style={styles.description}>{vendor.description}</Text> : null}

        <View style={styles.gallery}>
          {(vendor.media ?? []).filter((item) => item.kind === "gallery" || item.kind === "cover").length === 0 ? (
            <Text style={styles.muted}>No photos available yet.</Text>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.galleryList}>
              {vendor.media.filter((item) => item.kind === "gallery" || item.kind === "cover").map((item) => (
                <Image key={item.id} source={{ uri: publicMediaUrl(item.storagePath) }} style={styles.galleryImage} accessibilityLabel={item.caption ?? `${vendor.businessName} photo`} />
              ))}
            </ScrollView>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Price guide</Text>
          <Text style={styles.price}>{priceText(categoryPrice, vendor.category.slug)}</Text>
          <Text style={styles.muted}>The Mehflix team confirms your final price.</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Packages</Text>
          {vendor.packages.length === 0 ? <Text style={styles.muted}>No packages are listed yet.</Text> : vendor.packages.map((item) => {
            const display: PriceDisplay = {
              mode: item.pricingMode,
              from: item.priceAmount,
              to: item.priceMaxAmount,
              unit: item.priceUnit,
            };
            return (
              <Pressable key={item.id} accessibilityRole="radio" accessibilityState={{ selected: selectedPackageId === item.id }} style={[styles.package, selectedPackageId === item.id && styles.packageSelected]} onPress={() => setSelectedPackageId(selectedPackageId === item.id ? "" : item.id)}>
                <Text style={styles.packageName}>{item.name}</Text>
                {item.description ? <Text style={styles.muted}>{item.description}</Text> : null}
                {item.maxGuests ? <Text style={styles.muted}>Up to {item.maxGuests.toLocaleString("en-PK")} guests</Text> : null}
                <Text style={styles.price}>{priceText(display, vendor.category.slug)}</Text>
              </Pressable>
            );
          })}
          {vendor.packages.length > 0 ? (
            <Pressable style={styles.optionButton} onPress={() => setPicker("package")} accessibilityRole="button">
              <Text style={styles.optionText}>{activePackage?.name ?? "Package: optional"}</Text>
            </Pressable>
          ) : null}
          <Pressable style={styles.optionButton} onPress={() => setPicker("session")} accessibilityRole="button">
            <Text style={styles.optionText}>{currentSession ? `${currentSession.name} · ${currentSession.date}` : "Choose an event day (optional)"}</Text>
          </Pressable>
          <TextInput value={itemNote} onChangeText={setItemNote} style={styles.input} placeholder="Note for our team (optional)" placeholderTextColor={colors.muted} maxLength={300} accessibilityLabel="Optional note for the Mehflix team" />
          {draftError ? <Text style={styles.error}>{draftError}</Text> : null}
          {addMessage ? <Text style={styles.success}>{addMessage}</Text> : null}
          <Pressable disabled={adding || draftLoading} style={[styles.primary, (adding || draftLoading) && styles.disabled]} onPress={() => void add()}>
            <Text style={styles.primaryText}>{adding ? "Adding…" : "Add to my plan"}</Text>
          </Pressable>
          {draft?.items.some((item) => item.vendorId === vendor.id) ? <Pressable style={styles.secondary} onPress={() => router.push("/(tabs)/plan")}><Text style={styles.secondaryText}>View my plan</Text></Pressable> : null}
        </View>

        {factList.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Facts</Text>
            {factList.map(([label, value]) => <Text key={label} style={styles.detail}>{label}: {value}</Text>)}
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Availability</Text>
          <Text style={styles.muted}>Booked days are crossed out. Your event days are highlighted. Times use Pakistan time.</Text>
          <View style={styles.monthHeader}>
            <Pressable accessibilityRole="button" accessibilityLabel="Previous month" style={styles.monthArrow} onPress={() => setMonth((value) => shiftMonth(value, -1))}><Text style={styles.monthArrowText}>‹</Text></Pressable>
            <Text style={styles.monthTitle}>{calendarTitle(month)}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Next month" style={styles.monthArrow} onPress={() => setMonth((value) => shiftMonth(value, 1))}><Text style={styles.monthArrowText}>›</Text></Pressable>
          </View>
          {calendarLoading ? <ActivityIndicator color={colors.red} /> : calendarError ? <Pressable onPress={() => void loadCalendar()}><Text style={styles.error}>{calendarError}</Text></Pressable> : (
            <>
              <View style={styles.calendarGrid}>
                {["S", "M", "T", "W", "T", "F", "S"].map((day, index) => <Text key={`${day}-${index}`} style={styles.weekday}>{day}</Text>)}
                {Array.from({ length: weekdayOffset }, (_, index) => <View key={`blank-${index}`} style={styles.calendarCell} />)}
                {Array.from({ length: daysInMonth }, (_, index) => {
                  const day = index + 1;
                  const iso = `${month}-${String(day).padStart(2, "0")}`;
                  const busy = busyDays.has(iso);
                  const selected = eventDates.has(iso);
                  return (
                    <View key={iso} style={[styles.calendarCell, selected && styles.eventDay]}>
                      <Text style={[styles.dayNumber, busy && styles.busyDay, selected && styles.eventDayText]} accessibilityLabel={`${iso}${busy ? ", booked" : ""}${selected ? ", your event day" : ""}`}>{day}</Text>
                    </View>
                  );
                })}
              </View>
              <Text style={styles.calendarLegend}>Crossed out: booked · Red outline: your event day</Text>
            </>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Reviews</Text>
          {reviewError ? <Pressable onPress={() => void retryReviews()}><Text style={styles.error}>{reviewError}</Text></Pressable> : reviews.length === 0 ? <Text style={styles.muted}>No published reviews yet.</Text> : reviews.map((review) => (
            <View key={review.id} style={styles.review}>
              <Text style={styles.packageName}>{"★".repeat(Math.max(0, Math.min(5, review.rating)))} · {review.authorName || "Verified client"}</Text>
              {review.text ? <Text style={styles.detail}>{review.text}</Text> : null}
              <Text style={styles.muted}>{new Date(review.createdAt).toLocaleDateString("en-PK", { timeZone: "Asia/Karachi" })}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
      <ChoiceModal
        visible={picker !== null}
        title={picker === "package" ? "Choose an optional package" : "Choose an event day"}
        options={picker === "package" ? packageOptions : sessionOptions}
        onChoose={(option) => {
          if (picker === "package") setSelectedPackageId(option.value);
          else setSelectedSessionKey(option.value);
          setPicker(null);
        }}
        onClose={() => setPicker(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 40 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper, padding: 20 },
  title: { color: colors.navy, fontSize: 28, fontWeight: "800" },
  meta: { color: colors.muted, marginTop: 6 },
  rating: { color: colors.navy, marginTop: 8, fontWeight: "700" },
  description: { color: colors.navy, lineHeight: 22, marginTop: 12 },
  muted: { color: colors.muted, marginTop: 4, lineHeight: 20 },
  gallery: { marginTop: 16, minHeight: 90, justifyContent: "center" },
  galleryList: { gap: 10 },
  galleryImage: { width: 250, height: 190, borderRadius: 14, backgroundColor: colors.line },
  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 16, marginTop: 16 },
  sectionTitle: { color: colors.navy, fontSize: 18, fontWeight: "800", marginBottom: 8 },
  package: { borderTopWidth: 1, borderTopColor: colors.line, paddingVertical: 12 },
  packageSelected: { backgroundColor: colors.paper, paddingHorizontal: 8, borderRadius: 8 },
  packageName: { color: colors.navy, fontWeight: "800" },
  price: { color: colors.red, marginTop: 6, fontWeight: "800" },
  detail: { color: colors.navy, marginTop: 5, lineHeight: 20 },
  optionButton: { minHeight: 48, justifyContent: "center", borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 12, marginTop: 8 },
  optionText: { color: colors.navy, fontWeight: "700" },
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 12, color: colors.navy, backgroundColor: colors.paper, marginTop: 8 },
  primary: { minHeight: 52, borderRadius: 12, backgroundColor: colors.red, alignItems: "center", justifyContent: "center", marginTop: 12 },
  disabled: { opacity: 0.55 },
  primaryText: { color: colors.white, fontWeight: "800", fontSize: 16 },
  secondary: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.navy, alignItems: "center", justifyContent: "center", marginTop: 10 },
  secondaryText: { color: colors.navy, fontWeight: "800" },
  error: { color: colors.red, textAlign: "center", marginTop: 8 },
  success: { color: colors.success, marginTop: 8, fontWeight: "700" },
  link: { color: colors.red, marginTop: 12, fontWeight: "700" },
  monthHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 10, marginBottom: 8 },
  monthArrow: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  monthArrowText: { color: colors.navy, fontSize: 28, fontWeight: "700" },
  monthTitle: { color: colors.navy, fontSize: 16, fontWeight: "800" },
  calendarGrid: { flexDirection: "row", flexWrap: "wrap" },
  weekday: { width: "14.28%", textAlign: "center", color: colors.muted, fontWeight: "700", paddingVertical: 8 },
  calendarCell: { width: "14.28%", minHeight: 40, alignItems: "center", justifyContent: "center" },
  dayNumber: { color: colors.navy, padding: 5 },
  busyDay: { color: colors.muted, textDecorationLine: "line-through" },
  eventDay: { borderWidth: 1, borderColor: colors.red, borderRadius: 999 },
  eventDayText: { color: colors.red, fontWeight: "800" },
  calendarLegend: { color: colors.muted, fontSize: 12, marginTop: 8 },
  review: { borderTopWidth: 1, borderTopColor: colors.line, paddingVertical: 12 },
});
