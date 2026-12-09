/**
 * Demo data mirroring the Figma screens. Replace with API calls to
 * http://localhost:4000 once the corresponding endpoints exist.
 * Amounts are whole rupees here (the API uses paisa — divide by 100).
 */
import type { RunLine } from "@/components/ui/production";
import type { Tier } from "@/components/ui";

export type Vendor = {
  slug: string;
  name: string;
  city: string;
  category: string;
  categorySlug: string;
  tier: Tier;
  rating: number;
  reviews: number;
  from: number;
  image: string;
  capacity?: string;
  responseTime?: string;
  blurb: string;
};

export const vendors: Vendor[] = [
  {
    slug: "the-grand-atrium",
    name: "The Grand Atrium",
    city: "Islamabad",
    category: "Venue",
    categorySlug: "venues",
    tier: "trusted",
    rating: 4.9,
    reviews: 38,
    from: 450000,
    image: "/images/grand-atrium.jpg",
    capacity: "Up to 350 guests",
    responseTime: "Replies in 2 hours",
    blurb: "Glass-walled hall facing the Margalla Hills, with in-house lighting and catering kitchen.",
  },
  {
    slug: "sonic-craft-pk",
    name: "Sonic Craft PK",
    city: "Lahore",
    category: "Sound and lights",
    categorySlug: "sound-and-lights",
    tier: "verified",
    rating: 4.8,
    reviews: 52,
    from: 180000,
    image: "/images/sound-crew.jpg",
    responseTime: "Replies in 2 hours",
    blurb: "Line arrays, moving heads and a full crew for concerts and brand launches.",
  },
  {
    slug: "stagecraft-lahore",
    name: "Stagecraft Lahore",
    city: "Lahore",
    category: "Event production",
    categorySlug: "sound-and-lights",
    tier: "verified",
    rating: 4.7,
    reviews: 31,
    from: 210000,
    image: "/images/concert-lahore.jpg",
    responseTime: "Replies in 4 hours",
    blurb: "Concert-scale stages, LED walls and show calling.",
  },
  {
    slug: "the-stage-house",
    name: "The Stage House",
    city: "Lahore",
    category: "Sound and lights",
    categorySlug: "sound-and-lights",
    tier: "listed",
    rating: 4.6,
    reviews: 12,
    from: 165000,
    image: "/images/grand-atrium.jpg",
    blurb: "Compact PA and lighting packages for corporate dinners.",
  },
  {
    slug: "islamabad-stageworks",
    name: "Islamabad Stageworks",
    city: "Islamabad",
    category: "Stage and decor",
    categorySlug: "stage-and-decor",
    tier: "verified",
    rating: 4.7,
    reviews: 24,
    from: 420000,
    image: "/images/concert-stage.jpg",
    responseTime: "Replies in 2 hours",
    blurb: "Truss, stage deck, LED wall and installation crew.",
  },
  {
    slug: "spice-route-catering",
    name: "Spice Route Catering",
    city: "Rawalpindi",
    category: "Catering",
    categorySlug: "catering",
    tier: "verified",
    rating: 4.5,
    reviews: 40,
    from: 1800,
    image: "/images/grand-atrium.jpg",
    blurb: "Per-head menus for 50 to 1,000 guests.",
  },
];

export const vendorBySlug = (slug: string) => vendors.find((v) => v.slug === slug);

export const categories = [
  {
    slug: "venues",
    name: "Venues",
    intro: "Halls, lawns and rooftops for launches, concerts and dinners.",
    hero: "/images/grand-atrium.jpg",
  },
  {
    slug: "sound-and-lights",
    name: "Sound & lights",
    intro: "Book sound engineers, lighting crews and full production teams.",
    hero: "/images/sound-crew-wide.jpg",
  },
  {
    slug: "stage-and-decor",
    name: "Stage & decor",
    intro: "Truss, staging, LED walls, florals and set builds.",
    hero: "/images/concert-stage.jpg",
  },
  {
    slug: "catering",
    name: "Catering",
    intro: "Menus, service staff and live stations for any headcount.",
    hero: "/images/grand-atrium.jpg",
  },
];

export const eventTypes = ["Corporate and brand", "Concerts", "University events", "Birthdays", "Weddings"];

export const productLaunch: { title: string; meta: string; lines: RunLine[] } = {
  title: "Product launch",
  meta: "Islamabad · Fri 14 March",
  lines: [
    { time: "06:00", activity: "Load-in", slot: "Stage and truss", status: "quotes", statusLabel: "3 quotes in" },
    { time: "09:00", activity: "Sound check", slot: "Sound and lights", status: "booked" },
    { time: "13:00", activity: "Doors open", slot: "Catering", status: "waiting" },
    { time: "18:00", activity: "Show", slot: "Artists", status: "add" },
  ],
};

export type HostEvent = {
  id: string;
  name: string;
  city: string;
  dates: string;
  guests: number;
  stage: string;
  budget: number;
  type: string;
  lines: RunLine[];
};

export const hostEvents: HostEvent[] = [
  {
    id: "brand-futures-2027",
    name: "Brand Futures 2027",
    city: "Islamabad",
    dates: "18–19 Feb 2027",
    guests: 220,
    stage: "In planning",
    budget: 2400000,
    type: "Corporate / brand",
    lines: [
      { time: "06:00", activity: "Load-in", slot: "Stage and truss", status: "quotes", statusLabel: "3 quotes in", href: "/host/quotes/compare" },
      { time: "09:00", activity: "Sound check", slot: "Sound and lights", status: "booked", href: "/host/bookings/MF-204" },
      { time: "13:00", activity: "Doors open", slot: "Catering", status: "waiting" },
      { time: "15:00", activity: "Keynote", slot: "AV and screens", status: "quotes", statusLabel: "2 quotes in" },
      { time: "18:00", activity: "Show", slot: "Artists", status: "add" },
    ],
  },
  {
    id: "lahore-live",
    name: "Lahore Live",
    city: "Lahore",
    dates: "23 Feb 2027",
    guests: 800,
    stage: "Quotes pending",
    budget: 5200000,
    type: "Concert",
    lines: [
      { time: "08:00", activity: "Load-in", slot: "Stage and truss", status: "waiting" },
      { time: "14:00", activity: "Line check", slot: "Sound and lights", status: "quotes", statusLabel: "4 quotes in" },
      { time: "19:00", activity: "Gates open", slot: "Security", status: "add" },
      { time: "21:00", activity: "Headline set", slot: "Artists", status: "add" },
    ],
  },
];

export const eventById = (id: string) => hostEvents.find((e) => e.id === id);

export type Quote = {
  id: string;
  vendorSlug: string;
  vendor: string;
  tier: Tier;
  slot: string;
  scope: string;
  validUntil: string;
  responseTime: string;
  revisions: { n: number; price: number; delta?: number }[];
  includes: string[];
};

export const quotes: Quote[] = [
  {
    id: "Q-1182",
    vendorSlug: "islamabad-stageworks",
    vendor: "Islamabad Stageworks",
    tier: "verified",
    slot: "Stage and truss",
    scope: "Truss, stage deck, LED wall and installation crew",
    validUntil: "28 February",
    responseTime: "Replies in 2 hours",
    revisions: [
      { n: 1, price: 450000 },
      { n: 2, price: 425000, delta: -25000 },
      { n: 3, price: 440000, delta: 15000 },
      { n: 4, price: 432000, delta: -8000 },
    ],
    includes: ["40 × 24 ft stage deck", "P3.9 LED wall 20 × 10 ft", "Ground-support truss", "6-person crew, load-in and strike"],
  },
  {
    id: "Q-1190",
    vendorSlug: "stagecraft-lahore",
    vendor: "Stagecraft Lahore",
    tier: "verified",
    slot: "Stage and truss",
    scope: "Stage deck, truss roof and LED wall",
    validUntil: "25 February",
    responseTime: "Replies in 4 hours",
    revisions: [{ n: 1, price: 468000 }],
    includes: ["36 × 20 ft stage deck", "Truss roof system", "P4.8 LED wall 16 × 9 ft", "5-person crew"],
  },
  {
    id: "Q-1203",
    vendorSlug: "the-stage-house",
    vendor: "The Stage House",
    tier: "listed",
    slot: "Stage and truss",
    scope: "Modular stage and backdrop",
    validUntil: "22 February",
    responseTime: "Replies in 1 day",
    revisions: [
      { n: 1, price: 395000 },
      { n: 2, price: 389000, delta: -6000 },
    ],
    includes: ["32 × 16 ft modular stage", "Printed backdrop", "4-person crew"],
  },
];

export const months = [
  { label: "Sep", a: 38, b: 20 },
  { label: "Oct", a: 52, b: 28 },
  { label: "Nov", a: 46, b: 26 },
  { label: "Dec", a: 66, b: 36 },
  { label: "Jan", a: 71, b: 40 },
  { label: "Feb", a: 84, b: 48 },
];
