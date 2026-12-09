/**
 * Urdu (اردو) strings for the /ur routes.
 * Body copy uses Urdu (Extended Arabic-Indic) numerals; PKR prices stay Latin ("PKR 450,000").
 */
import type { RunStatus, Tier } from "@/components/ui";

const URDU_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

/** Convert Latin digits to Urdu numerals. Decimal point becomes the Arabic decimal separator (۴٫۹). */
export function urNum(value: string | number) {
  return String(value)
    .replace(/(\d)\.(\d)/g, "$1٫$2")
    .replace(/\d/g, (d) => URDU_DIGITS[Number(d)]!);
}

export const ur = {
  brand: "محفلکس",
  homeLabel: "محفلکس، مرکزی صفحہ",
  skip: "مواد پر جائیں",
  english: "English",
  city: "اسلام آباد",
  nav: {
    categories: "کیٹیگریز",
    howItWorks: "طریقہ کار",
    listBusiness: "اپنا کاروبار درج کریں",
    login: "لاگ ان",
    signup: "اکاؤنٹ بنائیں",
  },
  footer: {
    categories: "کیٹیگریز",
    help: "مدد",
    contact: "رابطہ",
  },
  tabs: {
    home: "ہوم",
    events: "ایونٹس",
    search: "تلاش",
    messages: "پیغامات",
    profile: "پروفائل",
  },
  landing: {
    title: "پورا ایونٹ ایک رن شیٹ پر پلان کریں",
    titleMobile: "اپنے پورے ایونٹ کا رن شیٹ بنائیں",
    lead: "وینڈر شامل کریں، کوٹیشنز کا موازنہ کریں اور محفوظ ایڈوانس سے بُک کریں۔",
    leadMobile: "اسلام آباد میں ایک پروڈکٹ لانچ کا شیڈول۔",
    cta: "اپنی رن شیٹ شروع کریں",
    steps: ["وقت اور کام درج کریں", "کوٹیشنز مانگیں", "وینڈر بُک کریں"],
    eventTypes: "ایونٹ کی قسم",
    types: ["کارپوریٹ", "کنسرٹ", "یونیورسٹی", "سالگرہ", "شادی"],
    more: "مزید",
    featured: "منتخب وینڈرز",
    featuredMobile: "منتخب وینڈر",
    trust: "تصدیق اور محفوظ ایڈوانس",
    trustBody: "MEHFLIX کے ذریعے بُک کریں اور محفوظ ایڈوانس ادا کریں۔",
    company: "کمپنی کے ایونٹس",
    companyBody: "اپنی ٹیم، سیشن اور بجٹ ایک رن شیٹ پر رکھیں۔",
  },
  runSheet: {
    title: "پروڈکٹ لانچ",
    meta: `اسلام آباد، جمعہ ${urNum(14)} مارچ`,
    time: "وقت",
    activity: "سرگرمی",
    slot: "وینڈر",
    status: "اسٹیٹس",
    lines: [
      { time: "06:00", activity: "سامان کی آمد", slot: "اسٹیج اور ٹرس", status: "quotes", label: `${urNum(3)} کوٹیشنز` },
      { time: "09:00", activity: "ساؤنڈ چیک", slot: "آواز اور روشنی", status: "booked", label: "بُک ہو گیا" },
      { time: "13:00", activity: "دروازے کھلیں گے", slot: "کیٹرنگ", status: "waiting", label: "کوٹیشن کا انتظار" },
      { time: "18:00", activity: "پرفارمنس", slot: "فنکار", status: "add", label: "وینڈر شامل کریں" },
    ] as { time: string; activity: string; slot: string; status: RunStatus; label: string }[],
  },
  tiers: {
    listed: "فہرست میں",
    verified: "تصدیق شدہ",
    trusted: "قابل اعتماد",
  } satisfies Record<Tier, string>,
  vendor: {
    breadcrumb: "وینڈرز",
    startingPrice: "ابتدائی قیمت",
    advanceProtected: "ایڈوانس کی ادائیگی محفوظ ہے",
    requestQuote: "کوٹیشن مانگیں",
    whatsapp: "واٹس ایپ پر چیٹ",
    gallery: "گیلری",
    packages: "پیکجز",
    availability: "دستیابی",
    availabilityMobile: "دستیابی اور جائزے",
    reviews: "جائزے",
    stars: "ستارے",
    booked: "بُک شدہ",
    available: "دستیاب",
    notFound: "یہ وینڈر نہیں ملا",
  },
  states: {
    loading: "لوڈ ہو رہا ہے",
    empty: "کوئی نتیجہ نہیں",
    emptyBody: "بعد میں دوبارہ دیکھیں",
    retry: "دوبارہ کوشش کریں",
    retryBody: "کنکشن چیک کریں",
  },
};

/** Urdu copy for vendors in the mock catalogue. Unknown slugs fall back to the English record. */
export const vendorUr: Record<
  string,
  { name: string; city: string; category: string; packageName: string; month: string; reviewer: string; review: string }
> = {
  "the-grand-atrium": {
    name: "دی گرینڈ ایٹریم",
    city: "اسلام آباد",
    category: "مقام",
    packageName: "مکمل ایٹریم بکنگ",
    month: `فروری ${urNum(2027)}`,
    reviewer: "حرا اے",
    review: "بہترین انتظام اور بروقت رسپانس۔",
  },
  "sonic-craft-pk": {
    name: "سونک کرافٹ",
    city: "لاہور",
    category: "آواز اور روشنی",
    packageName: "کنسرٹ ساؤنڈ اور لائٹس",
    month: `فروری ${urNum(2027)}`,
    reviewer: "علی ر",
    review: "پیشہ ور عملہ اور صاف آواز۔",
  },
  "stagecraft-lahore": {
    name: "اسٹیج کرافٹ لاہور",
    city: "لاہور",
    category: "ایونٹ پروڈکشن",
    packageName: "اسٹیج، ٹرس اور ایل ای ڈی وال",
    month: `فروری ${urNum(2027)}`,
    reviewer: "سارہ ک",
    review: "وقت پر سیٹ اپ مکمل ہوا۔",
  },
  "islamabad-stageworks": {
    name: "اسلام آباد اسٹیج ورکس",
    city: "اسلام آباد",
    category: "اسٹیج اور سجاوٹ",
    packageName: "اسٹیج ڈیک اور ایل ای ڈی وال",
    month: `فروری ${urNum(2027)}`,
    reviewer: "عمر ف",
    review: "مضبوط اسٹیج اور محنتی ٹیم۔",
  },
};
