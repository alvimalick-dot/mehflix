/**
 * Partner (vendor) workspace demo data, mirroring the Figma partner boards.
 * Live data comes from `lib/api/partner.ts`; these records are the fallback shown when
 * signed out or when the API is offline, and they define the shapes the screens render.
 * Amounts are whole rupees (the API uses paisa — divide by 100).
 */
import type { Revision } from "@/components/ui/production";

export const partner = {
  name: "Sonic Craft PK",
  owner: "Ali Raza",
  city: "Lahore",
  category: "Sound & lights",
  subtype: "Live production",
  phone: "321 555 0182",
  radius: "Lahore and nearby cities",
  cities: "Lahore, Islamabad and Rawalpindi",
  capacity: "Indoor PA: 800 guests · Outdoor PA: 1,200",
  crew: "Stage crew: 6 technicians",
  description: "Live audio, lighting and stage production.",
  photos: 3,
  today: "Friday, 29 January 2027",
  plan: "Free listing",
  verificationId: "V-824",
};

export const partnerStats = {
  newRequests: 8,
  pendingQuotes: 3,
  upcomingEvents: 5,
  avgResponse: "2h 14m",
};

/** Requests vs awarded bookings per month. */
export const partnerMonths = [
  { label: "Sep", a: 38, b: 20 },
  { label: "Oct", a: 52, b: 28 },
  { label: "Nov", a: 46, b: 25 },
  { label: "Dec", a: 66, b: 36 },
  { label: "Jan", a: 71, b: 40 },
  { label: "Feb", a: 84, b: 49 },
];

/** Booking value vs advances per month, in PKR thousands. */
export const earningsMonths = [
  { label: "Sep", a: 150, b: 96 },
  { label: "Oct", a: 220, b: 145 },
  { label: "Nov", a: 196, b: 125 },
  { label: "Dec", a: 272, b: 175 },
  { label: "Jan", a: 294, b: 190 },
  { label: "Feb", a: 345, b: 225 },
];

export const earnings = {
  period: "January–February 2027",
  booked: 550000,
  advancesPaid: 54000,
  outstanding: 496000,
  paidAdvances: 1,
};

/* ------------------------------------------------------------------ */
/* Verification                                                        */
/* ------------------------------------------------------------------ */

export type VerificationStatus = "draft" | "review" | "rejected" | "more-info" | "submitted" | "approved";

export const verificationStates: Record<
  VerificationStatus,
  { title: string; chip: string; panelTitle: string; heading: string; body: string; action: { label: string; href: string; primary: boolean } }
> = {
  draft: {
    title: "Not submitted",
    chip: "Draft",
    panelTitle: "Application status",
    heading: "Finish your application",
    body: "Add your business details and verification files, then submit them for review.",
    action: { label: "Continue application", href: "/partner/onboarding", primary: true },
  },
  approved: {
    title: "Verified",
    chip: "Verified",
    panelTitle: "Application status",
    heading: "Your business is verified",
    body: "Your listing is live in the marketplace.",
    action: { label: "Edit listing", href: "/partner/listing", primary: false },
  },
  review: {
    title: "Under review",
    chip: "Under review",
    panelTitle: "Application status",
    heading: "Application received",
    body: "We’re checking Sonic Craft PK’s submitted documents.",
    action: { label: "View documents", href: "/partner/onboarding?step=3", primary: false },
  },
  submitted: {
    title: "Under review",
    chip: "Submitted",
    panelTitle: "Application status",
    heading: "Documents received",
    body: "Sonic Craft PK’s documents were received. Most reviews finish within two working days.",
    action: { label: "View documents", href: "/partner/onboarding?step=3", primary: false },
  },
  rejected: {
    title: "Rejected",
    chip: "Action required",
    panelTitle: "Action required",
    heading: "Replace the registration file",
    body: "The copy was unreadable. Upload a legible copy with all pages.",
    action: { label: "Resubmit files", href: "/partner/onboarding?step=3", primary: true },
  },
  "more-info": {
    title: "Needs more info",
    chip: "Action required",
    panelTitle: "Action required",
    heading: "Provide proof of address",
    body: "The submitted address doesn’t match the registration.",
    action: { label: "Resubmit files", href: "/partner/onboarding?step=3", primary: true },
  },
};

export const tierNotes = {
  listed: "Public listing is active",
  verified: "Identity and business checks",
  trusted: "Higher marketplace trust tier",
} as const;

export const verificationDocs = [
  { label: "Government ID", file: "CNIC-front.pdf", state: "complete" as const },
  { label: "Registration", file: "SECP-registration.pdf", state: "uploading" as const, progress: 75 },
  { label: "Work photos", file: "", state: "empty" as const },
];

/* ------------------------------------------------------------------ */
/* Requests and quotes                                                 */
/* ------------------------------------------------------------------ */

export type RequestStatus = "new" | "sent";

export type PartnerRequest = {
  id: string;
  event: string;
  client: string;
  company: string;
  city: string;
  venue: string;
  date: string;
  shortDate: string;
  guests: number;
  status: RequestStatus;
  budget: string;
  lines: { activity: string; time: string; need: string }[];
  attachment?: string;
  quoteId: string;
};

export const partnerRequests: PartnerRequest[] = [
  {
    id: "brand-futures-2027",
    event: "Brand Futures 2027",
    client: "Hira Ahmed",
    company: "Brand Futures Studio",
    city: "Islamabad",
    venue: "The Grand Atrium, Islamabad",
    date: "18 February",
    shortDate: "18 Feb",
    guests: 220,
    status: "new",
    budget: "PKR 150,000 – 220,000",
    lines: [
      { activity: "Keynote", time: "10:00 AM", need: "220 guests · Two wireless microphones and a PA" },
      { activity: "Networking", time: "6:00 PM", need: "Warm stage lighting and background sound" },
    ],
    attachment: "Brand-Futures-brief.pdf",
    quoteId: "MF-204",
  },
  {
    id: "lahore-live",
    event: "Lahore Live",
    client: "Usman Tariq",
    company: "Live Nation PK",
    city: "Lahore",
    venue: "Expo Centre, Lahore",
    date: "23 February",
    shortDate: "23 Feb",
    guests: 800,
    status: "new",
    budget: "PKR 200,000 – 260,000",
    lines: [
      { activity: "Line check", time: "2:00 PM", need: "Line array, monitors and two engineers" },
      { activity: "Headline set", time: "9:00 PM", need: "Moving heads, haze and follow spot" },
    ],
    quoteId: "MF-211",
  },
  {
    id: "campus-connect",
    event: "Campus Connect",
    client: "Sara Malik",
    company: "FAST Student Council",
    city: "Rawalpindi",
    venue: "Main auditorium, Rawalpindi",
    date: "25 February",
    shortDate: "25 Feb",
    guests: 350,
    status: "sent",
    budget: "PKR 100,000 – 140,000",
    lines: [{ activity: "Panel talk", time: "11:00 AM", need: "Four lapel mics and a compact PA" }],
    quoteId: "MF-198",
  },
];

export const requestById = (id: string) => partnerRequests.find((r) => r.id === id);

export const requestStatusLabel: Record<RequestStatus, string> = { new: "New", sent: "Quote sent" };

export type QuoteLine = { id: string; label: string; amount: number };

export const draftQuote = {
  lines: [
    { id: "l1", label: "PA and microphones", amount: 85000 },
    { id: "l2", label: "Lighting and crew", amount: 95000 },
  ] satisfies QuoteLine[],
  inclusions: "Setup, soundcheck and teardown",
  validUntil: "29 January 2027",
  advancePct: 30,
  terms: "Venue access 3 hours before doors",
  billTo: "Brand Futures Studio",
};

export const quoteRevisions: Revision[] = [
  { n: 1, price: 195000 },
  { n: 2, price: 185000, delta: -10000 },
  { n: 3, price: 188000, delta: 3000 },
  { n: 4, price: 180000, delta: -8000 },
];

/* ------------------------------------------------------------------ */
/* Bookings                                                            */
/* ------------------------------------------------------------------ */

export type BookingStatus = "requested" | "accepted" | "paid" | "completed" | "cancelled" | "rejected" | "expired";

export type PartnerBooking = {
  id: string;
  event: string;
  date: string;
  isoDate: string;
  city: string;
  venue: string;
  total: number;
  advance: number;
  status: BookingStatus;
  /** Client contact. The API doesn't share it yet, so live bookings leave these empty. */
  client?: string;
  company?: string;
  mobile?: string;
};

export const partnerBookings: PartnerBooking[] = [
  {
    id: "MF-204",
    event: "Brand Futures 2027",
    date: "18 February",
    isoDate: "2027-02-18",
    city: "Islamabad",
    venue: "The Grand Atrium, Islamabad",
    total: 180000,
    advance: 54000,
    status: "paid",
    client: "Hira Ahmed",
    company: "Brand Futures Studio",
    mobile: "+92 300 1234567",
  },
  {
    id: "MF-211",
    event: "Lahore Live",
    date: "23 February",
    isoDate: "2027-02-23",
    city: "Lahore",
    venue: "Expo Centre, Lahore",
    total: 240000,
    advance: 0,
    status: "accepted",
    client: "Usman Tariq",
    company: "Live Nation PK",
    mobile: "+92 321 7654321",
  },
  {
    id: "MF-198",
    event: "Campus Connect",
    date: "25 February",
    isoDate: "2027-02-25",
    city: "Rawalpindi",
    venue: "Main auditorium, Rawalpindi",
    total: 130000,
    advance: 39000,
    status: "completed",
    client: "Sara Malik",
    company: "FAST Student Council",
    mobile: "+92 333 1112233",
  },
];

export const bookingById = (id: string) => partnerBookings.find((b) => b.id === id);

export const bookingStatusLabel: Record<BookingStatus, string> = {
  requested: "Requested",
  paid: "Advance paid",
  accepted: "Accepted",
  completed: "Completed",
  cancelled: "Cancelled",
  rejected: "Declined",
  expired: "Expired",
};

/* ------------------------------------------------------------------ */
/* Calendar                                                            */
/* ------------------------------------------------------------------ */

export const calendarMonth = {
  label: "February 2027",
  /** 1 Feb 2027 is a Monday. */
  startWeekday: 0,
  days: 28,
  booked: [18, 19],
  blocked: [25],
  bookedNote: "18–19 February · Brand Futures",
  blockedNote: "25 February · Maintenance",
};

/** Date ranges (inclusive, Asia/Karachi calendar days) shown on the availability grid. */
export type DayRange = { id: string; from: string; to: string; label: string };

export const demoCalendar = {
  /** Month the grid opens on (0-based month). */
  start: { year: 2027, month: 1 },
  booked: [{ id: "MF-204", from: "2027-02-18", to: "2027-02-19", label: "Brand Futures" }] as DayRange[],
  blocked: [{ id: "blk-25", from: "2027-02-25", to: "2027-02-25", label: "Maintenance" }] as DayRange[],
};

/* ------------------------------------------------------------------ */
/* Listing                                                             */
/* ------------------------------------------------------------------ */

export type PartnerPackage = {
  id: string;
  name: string;
  description: string;
  pricingMode: "fixed" | "quote";
  /** Whole rupees; 0 when priced on request. */
  price: number;
  maxGuests?: number;
};

export type PartnerMedia = { id: string; url: string; kind: "gallery" | "cover" | "video"; caption?: string };

export const demoPackages: PartnerPackage[] = [
  { id: "pkg-full", name: "Full production", description: "PA, lighting, operators and teardown", pricingMode: "fixed", price: 180000 },
];

export const demoMedia: PartnerMedia[] = [
  { id: "m1", url: "/images/sound-crew.jpg", kind: "cover" },
  { id: "m2", url: "/images/concert-lahore.jpg", kind: "gallery" },
  { id: "m3", url: "/images/sound-crew-wide.jpg", kind: "gallery" },
];

/* ------------------------------------------------------------------ */
/* Subscription                                                        */
/* ------------------------------------------------------------------ */

export const plans = [
  {
    id: "free",
    name: "Free listing",
    price: "PKR 0",
    features: ["Marketplace listing", "Receive quote requests", "Basic availability calendar"],
    cta: "Current plan",
    current: true,
    dark: false,
  },
  {
    id: "pro",
    name: "Pro tools",
    price: "PKR 4,900 / month",
    features: ["Quote templates and PDFs", "Advanced availability tools", "Earnings insights"],
    cta: "Upgrade to Pro",
    current: false,
    dark: true,
  },
  {
    id: "featured",
    name: "Featured placement",
    price: "PKR 8,500 / campaign",
    features: ["Promoted category placement", "Choose campaign dates and cities", "Visibility reporting"],
    cta: "Book placement",
    current: false,
    dark: false,
  },
];

/* ------------------------------------------------------------------ */
/* Notifications                                                       */
/* ------------------------------------------------------------------ */

export const partnerNotifications = [
  { id: "n1", unread: true, time: "09:42", title: "New request · Brand Futures 2027", body: "Hira Ahmed asked for sound and lights on 18 February.", href: "/partner/requests/brand-futures-2027" },
  { id: "n2", unread: true, time: "08:15", title: "Advance paid · Booking MF-204", body: "PKR 54,000 protected advance received.", href: "/partner/bookings/MF-204" },
  { id: "n3", unread: false, time: "Yesterday", title: "New request · Lahore Live", body: "Usman Tariq asked for concert production on 23 February.", href: "/partner/requests/lahore-live" },
  { id: "n4", unread: false, time: "Mon", title: "Verification · Under review", body: "We’re checking your registration documents.", href: "/partner/verification" },
];
