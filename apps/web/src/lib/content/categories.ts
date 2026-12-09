/**
 * Editorial copy for category pages (hero image, intro line, featured heading).
 * Which categories exist, and their names, come from the API (`/api/config/categories`);
 * this file only adds words and pictures. Keyed by the UI slug (`toUiCategory`).
 * Mehflix covers every kind of event, so the copy never assumes one event type.
 */

export type CategoryContent = {
  /** Fallback display name when the API name is not available. */
  name: string;
  intro: string;
  hero: string;
  featuredHeading: string;
};

export const categoryContent: Record<string, CategoryContent> = {
  venues: {
    name: "Venues",
    intro: "Halls, lawns, farmhouses and rooftops for weddings, birthdays, company dinners and concerts.",
    hero: "/images/grand-atrium.jpg",
    featuredHeading: "Featured venues",
  },
  catering: {
    name: "Catering",
    intro: "Menus, live stations and service staff for any headcount, from family dinners to thousand-guest receptions.",
    hero: "/images/grand-atrium.jpg",
    featuredHeading: "Featured caterers",
  },
  "stage-and-decor": {
    name: "Stage & decor",
    intro: "Stages, florals, backdrops and lighting design, from a simple birthday setup to a full wedding or launch build.",
    hero: "/images/concert-stage.jpg",
    featuredHeading: "Featured stage and decor teams",
  },
  "sound-and-lights": {
    name: "Sound & lights",
    intro: "Sound systems, lighting rigs and crews for mehndis, conferences, parties and live shows.",
    hero: "/images/sound-crew-wide.jpg",
    featuredHeading: "Featured sound and lighting teams",
  },
  "photo-video": {
    name: "Photo & video",
    intro: "Photographers, videographers and drone crews to capture weddings, birthdays, corporate events and concerts.",
    hero: "/images/concert-lahore.jpg",
    featuredHeading: "Featured photo and video teams",
  },
  entertainers: {
    name: "Entertainers",
    intro: "Singers, bands, DJs, hosts and performers for any celebration or stage.",
    hero: "/images/concert-lahore.jpg",
    featuredHeading: "Featured entertainers",
  },
  "security-staffing": {
    name: "Security & staffing",
    intro: "Guards, ushers, hosts and event staff to keep guests safe and the day running smoothly.",
    hero: "/images/toolkit-crew.jpg",
    featuredHeading: "Featured security and staffing teams",
  },
  rentals: {
    name: "Rentals",
    intro: "Furniture, tents, generators, screens and equipment for events of every size.",
    hero: "/images/sound-crew.jpg",
    featuredHeading: "Featured rental companies",
  },
};

const FALLBACK: Omit<CategoryContent, "name"> = {
  intro: "Verified vendors for weddings, birthdays, corporate events and concerts.",
  hero: "/images/landing-stage.jpg",
  featuredHeading: "Featured vendors",
};

/** Copy for a category; unknown slugs get neutral copy with the given (API) name. */
export function categoryCopy(uiSlug: string, apiName?: string): CategoryContent {
  const c = categoryContent[uiSlug];
  if (c) return { ...c, name: apiName ?? c.name };
  const name = apiName ?? uiSlug.replace(/-/g, " ").replace(/^\w/, (m) => m.toUpperCase());
  return { name, ...FALLBACK, featuredHeading: `Featured ${name.toLowerCase()}` };
}
