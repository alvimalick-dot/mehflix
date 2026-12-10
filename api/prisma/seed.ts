import "dotenv/config";
import {
  PrismaClient,
  Role,
  VerificationStatus,
  TrustTier,
  PricingMode,
  CategoryFieldType,
  EventTypeChecklistKind,
  RejectionScope,
  CompanyMemberRole,
  CompanyMemberStatus,
} from "@prisma/client";

/** Demo vendors only; real vendors get their commission from an admin. */
const DEMO_COMMISSION_BPS = 1000;
import { demoSeedAllowed } from "./demo-data";

const prisma = new PrismaClient();

const pkr = (rupees: number): bigint => BigInt(Math.round(rupees * 100));

async function upsertAccount(
  email: string,
  displayName: string,
  role: Role,
): Promise<string> {
  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: { email },
  });
  await prisma.userRole.upsert({
    where: { userId_role: { userId: user.id, role } },
    update: {},
    create: { userId: user.id, role },
  });
  await prisma.profile.upsert({
    where: { userId: user.id },
    update: {},
    create: { userId: user.id, displayName },
  });
  return user.id;
}

async function main(): Promise<void> {
  console.log("Seeding Mehflix database (schema v2)...");
  console.log("  reference data: cities, categories, fields, event types, settings, refund rules, plans");

  // -------------------------------------------------------------------------
  // Cities (launch: Islamabad / Rawalpindi)
  // -------------------------------------------------------------------------
  const islamabad = await prisma.city.upsert({
    where: { slug: "islamabad" },
    update: { isActive: true, isLaunchEnabled: true },
    create: {
      slug: "islamabad",
      name: "Islamabad",
      region: "Islamabad Capital Territory",
      isActive: true,
      isLaunchEnabled: true,
    },
  });
  const rawalpindi = await prisma.city.upsert({
    where: { slug: "rawalpindi" },
    update: { isActive: true, isLaunchEnabled: true },
    create: {
      slug: "rawalpindi",
      name: "Rawalpindi",
      region: "Punjab",
      isActive: true,
      isLaunchEnabled: true,
    },
  });
  await prisma.city.upsert({
    where: { slug: "lahore" },
    update: {},
    create: { slug: "lahore", name: "Lahore", region: "Punjab", isActive: true, isLaunchEnabled: false },
  });

  // -------------------------------------------------------------------------
  // Vendor categories (launch: venues, sound & lights, stage & decor, catering)
  // -------------------------------------------------------------------------
  // Mehflix covers every kind of event: all categories are launched.
  // metadata.pricingModes: how a vendor in this category may show its price.
  //   starting_from = "From PKR X" (e.g. a venue, place only)
  //   range         = "PKR X – Y per head/dish" (e.g. catering)
  //   on_request    = "Priced by our team" (e.g. decor)
  const categorySeed = [
    { slug: "venues", name: "Venues", icon: "building", launch: true, sort: 1, pricingModes: ["starting_from"] },
    { slug: "catering", name: "Catering", icon: "utensils", launch: true, sort: 2, pricingModes: ["range"] },
    { slug: "stage_decor", name: "Stage & Decor", icon: "sparkles", launch: true, sort: 3, pricingModes: ["on_request"] },
    { slug: "sound_lights", name: "Sound & Lights", icon: "speaker", launch: true, sort: 4, pricingModes: ["starting_from", "on_request"] },
    { slug: "photo_video", name: "Photo & Video", icon: "camera", launch: true, sort: 5, pricingModes: ["starting_from", "on_request"] },
    { slug: "entertainers", name: "Entertainers", icon: "music", launch: true, sort: 6, pricingModes: ["starting_from", "on_request"] },
    { slug: "security_staffing", name: "Security & Staffing", icon: "shield", launch: true, sort: 7, pricingModes: ["starting_from", "range", "on_request"] },
    { slug: "rentals", name: "Rentals", icon: "package", launch: true, sort: 8, pricingModes: ["starting_from", "on_request"] },
  ] as const;

  const categories: Record<string, string> = {};
  for (const c of categorySeed) {
    const cat = await prisma.vendorCategory.upsert({
      where: { slug: c.slug },
      update: { name: c.name, icon: c.icon, isLaunchEnabled: c.launch, sortOrder: c.sort, metadata: { pricingModes: [...c.pricingModes] } },
      create: {
        slug: c.slug,
        name: c.name,
        icon: c.icon,
        isActive: true,
        isLaunchEnabled: c.launch,
        sortOrder: c.sort,
        metadata: { pricingModes: [...c.pricingModes] },
      },
    });
    categories[c.slug] = cat.id;
  }

  // -------------------------------------------------------------------------
  // Vendor subtypes (fixed ids for idempotency)
  // -------------------------------------------------------------------------
  const subtypeSeed = [
    { id: "11111111-1111-4111-8111-111111111101", category: "venues", slug: "banquet_hall", name: "Banquet Hall" },
    { id: "11111111-1111-4111-8111-111111111102", category: "venues", slug: "marquee", name: "Marquee / Lawn" },
    { id: "11111111-1111-4111-8111-111111111103", category: "sound_lights", slug: "pa_system", name: "PA System" },
    { id: "11111111-1111-4111-8111-111111111104", category: "stage_decor", slug: "stage", name: "Stage" },
    { id: "11111111-1111-4111-8111-111111111105", category: "catering", slug: "buffet", name: "Buffet" },
  ] as const;

  const subtypes: Record<string, string> = {};
  for (const s of subtypeSeed) {
    await prisma.vendorSubtype.upsert({
      where: { id: s.id },
      update: { categoryId: categories[s.category], slug: s.slug, name: s.name },
      create: { id: s.id, categoryId: categories[s.category], slug: s.slug, name: s.name, sortOrder: 1 },
    });
    subtypes[s.slug] = s.id;
  }

  // -------------------------------------------------------------------------
  // Category field definitions
  // -------------------------------------------------------------------------
  const fieldSeed: Array<{
    category: string;
    key: string;
    label: string;
    dataType: CategoryFieldType;
    isRequired: boolean;
    options?: unknown;
    sort: number;
  }> = [
    { category: "venues", key: "capacity", label: "Seating capacity", dataType: CategoryFieldType.number, isRequired: true, sort: 1 },
    { category: "venues", key: "indoor", label: "Indoor", dataType: CategoryFieldType.bool, isRequired: false, sort: 2 },
    { category: "venues", key: "parking", label: "Parking available", dataType: CategoryFieldType.bool, isRequired: false, sort: 3 },
    { category: "sound_lights", key: "wattage", label: "System wattage", dataType: CategoryFieldType.number, isRequired: false, sort: 1 },
    { category: "catering", key: "cuisine", label: "Cuisine", dataType: CategoryFieldType.select, isRequired: false, options: ["Pakistani", "Continental", "BBQ", "Desi"], sort: 1 },
  ];

  for (const f of fieldSeed) {
    const categoryId = categories[f.category];
    await prisma.categoryFieldDefinition.upsert({
      where: { categoryId_key: { categoryId, key: f.key } },
      update: { label: f.label, dataType: f.dataType, isRequired: f.isRequired, sortOrder: f.sort },
      create: {
        categoryId,
        key: f.key,
        label: f.label,
        dataType: f.dataType,
        isRequired: f.isRequired,
        options: f.options as never,
        sortOrder: f.sort,
      },
    });
  }

  // -------------------------------------------------------------------------
  // Event types (launch: corporate event, concert) + suggestions + checklists
  // -------------------------------------------------------------------------
  // Every event type is launched. metadata.defaultSessions are the parts of the
  // event a customer usually plans (each becomes an event session); start/end
  // are local Asia/Karachi times used until the customer sets their own.
  const R = EventTypeChecklistKind.requirement;
  const P = EventTypeChecklistKind.permit;
  const C = EventTypeChecklistKind.checklist;
  const evening = { start: "18:00", end: "23:00" };
  const daytime = { start: "09:00", end: "17:00" };
  const eventTypeSeed = [
    {
      code: "wedding", name: "Wedding", description: "Mehndi, barat and walima celebrations.", icon: "heart", sort: 1,
      sessions: [{ name: "Mehndi", ...evening }, { name: "Barat", ...evening }, { name: "Walima", ...evening }],
      suggestions: ["venues", "catering", "stage_decor", "photo_video", "sound_lights", "entertainers"],
      checklist: [
        { kind: C, label: "Confirm dates for each function", isRequired: true },
        { kind: R, label: "Finalise guest count per function", isRequired: true },
        { kind: C, label: "Choose decor theme and stage", isRequired: false },
      ],
    },
    {
      code: "birthday", name: "Birthday", description: "Birthday parties for kids and adults.", icon: "cake", sort: 2,
      sessions: [{ name: "Party", start: "17:00", end: "22:00" }],
      suggestions: ["venues", "catering", "stage_decor", "entertainers", "photo_video"],
      checklist: [{ kind: C, label: "Confirm guest count", isRequired: true }, { kind: C, label: "Cake and theme", isRequired: false }],
    },
    {
      code: "private_party", name: "Private Party", description: "Engagements, anniversaries, dholki and family gatherings.", icon: "party", sort: 3,
      sessions: [{ name: "Party", ...evening }],
      suggestions: ["venues", "catering", "stage_decor", "sound_lights", "photo_video"],
      checklist: [{ kind: C, label: "Confirm guest count", isRequired: true }],
    },
    {
      code: "corporate_event", name: "Corporate Event", description: "Conferences, launches, gala dinners and brand activations.", icon: "briefcase", sort: 4,
      sessions: [{ name: "Main event", ...daytime }],
      suggestions: ["venues", "catering", "sound_lights", "stage_decor", "photo_video"],
      checklist: [
        { kind: R, label: "Confirm venue capacity and layout", isRequired: true },
        { kind: R, label: "Finalise AV and staging requirements", isRequired: true },
        { kind: C, label: "Collect guest list and seating plan", isRequired: false },
      ],
    },
    {
      code: "concert", name: "Concert", description: "Live music events with staged production and crowd safety.", icon: "music", sort: 5,
      sessions: [{ name: "Sound check", start: "14:00", end: "18:00" }, { name: "Show", start: "19:00", end: "23:30" }],
      suggestions: ["venues", "sound_lights", "stage_decor", "security_staffing", "catering"],
      checklist: [
        { kind: P, label: "NOC from local administration", isRequired: true },
        { kind: R, label: "Crowd security plan and staffing", isRequired: true },
        { kind: R, label: "Sound limit compliance (dB)", isRequired: true },
        { kind: C, label: "Emergency and medical plan", isRequired: true },
      ],
    },
    {
      code: "university_event", name: "University Event", description: "Society events, fests, convocations and farewells.", icon: "graduation-cap", sort: 6,
      sessions: [{ name: "Event", ...daytime }],
      suggestions: ["venues", "sound_lights", "stage_decor", "catering", "security_staffing"],
      checklist: [{ kind: P, label: "Campus permission", isRequired: true }],
    },
    {
      code: "religious_gathering", name: "Religious Gathering", description: "Milad, dars, Quran khwani and iftar dinners.", icon: "moon", sort: 7,
      sessions: [{ name: "Gathering", start: "19:00", end: "22:00" }],
      suggestions: ["venues", "catering", "sound_lights", "stage_decor"],
      checklist: [{ kind: C, label: "Separate seating arrangements if needed", isRequired: false }],
    },
  ] as const;

  for (const et of eventTypeSeed) {
    const eventType = await prisma.eventType.upsert({
      where: { code: et.code },
      update: {
        name: et.name,
        description: et.description,
        icon: et.icon,
        isActive: true,
        isLaunchEnabled: true,
        sortOrder: et.sort,
        metadata: { defaultSessions: et.sessions.map((x) => ({ ...x })) },
      },
      create: {
        code: et.code,
        name: et.name,
        description: et.description,
        icon: et.icon,
        isActive: true,
        isLaunchEnabled: true,
        sortOrder: et.sort,
        metadata: { defaultSessions: et.sessions.map((x) => ({ ...x })) },
      },
    });

    let sort = 0;
    for (const slug of et.suggestions) {
      sort += 1;
      const categoryId = categories[slug];
      await prisma.eventTypeCategorySuggestion.upsert({
        where: { eventTypeId_categoryId: { eventTypeId: eventType.id, categoryId } },
        update: { sortOrder: sort },
        create: { eventTypeId: eventType.id, categoryId, sortOrder: sort },
      });
    }

    await prisma.eventTypeChecklistItem.deleteMany({ where: { eventTypeId: eventType.id } });
    if (et.checklist.length > 0) {
      await prisma.eventTypeChecklistItem.createMany({
        data: et.checklist.map((item, idx) => ({
          eventTypeId: eventType.id,
          kind: item.kind,
          label: item.label,
          isRequired: item.isRequired,
          sortOrder: idx + 1,
        })),
      });
    }
  }

  // -------------------------------------------------------------------------
  // Rejection reasons (canned)
  // -------------------------------------------------------------------------
  const rejectionSeed: Array<{ code: string; scope: RejectionScope; label: string; sort: number }> = [
    { code: "docs_unreadable", scope: RejectionScope.verification, label: "Documents are unreadable", sort: 1 },
    { code: "id_mismatch", scope: RejectionScope.verification, label: "ID details do not match", sort: 2 },
    { code: "doc_expired", scope: RejectionScope.verification, label: "Document has expired", sort: 3 },
    { code: "business_unverified", scope: RejectionScope.verification, label: "Business could not be verified", sort: 4 },
    { code: "review_spam", scope: RejectionScope.review, label: "Spam or promotional content", sort: 1 },
    { code: "review_offensive", scope: RejectionScope.review, label: "Offensive language", sort: 2 },
    { code: "review_off_topic", scope: RejectionScope.review, label: "Not relevant to the booking", sort: 3 },
    { code: "dispute_no_show", scope: RejectionScope.dispute, label: "Vendor did not show up", sort: 1 },
    { code: "dispute_quality", scope: RejectionScope.dispute, label: "Service quality below agreement", sort: 2 },
    { code: "dispute_payment", scope: RejectionScope.dispute, label: "Payment disagreement", sort: 3 },
    { code: "quote_over_budget", scope: RejectionScope.quote, label: "Over budget", sort: 1 },
    { code: "quote_out_of_scope", scope: RejectionScope.quote, label: "Out of scope", sort: 2 },
    { code: "quote_expired", scope: RejectionScope.quote, label: "Quote expired", sort: 3 },
  ];

  for (const r of rejectionSeed) {
    await prisma.rejectionReason.upsert({
      where: { code: r.code },
      update: { scope: r.scope, label: r.label, sortOrder: r.sort, isActive: true },
      create: { code: r.code, scope: r.scope, label: r.label, sortOrder: r.sort, isActive: true },
    });
  }

  // -------------------------------------------------------------------------
  // Platform settings
  // -------------------------------------------------------------------------
  const settings: Array<{ key: string; value: unknown; description: string }> = [
    { key: "protected_advance_percent", value: 20, description: "Default protected advance percentage of the agreed amount." },
    { key: "min_advance_percent", value: 10, description: "Minimum protected advance percentage." },
    { key: "max_advance_percent", value: 50, description: "Maximum protected advance percentage." },
    { key: "default_currency", value: "PKR", description: "Default display currency." },
    { key: "quote_validity_days", value: 7, description: "Days a vendor quote remains valid." },
    { key: "booking_auto_expire_hours", value: 72, description: "Hours before an unanswered booking request expires." },
    { key: "support_email", value: "support@mehflix.pk", description: "Customer support contact." },
  ];

  // Values are only set the first time: re-running the seed must never undo an admin's
  // change (for example the advance percent, which vendor commissions depend on).
  for (const s of settings) {
    await prisma.platformSetting.upsert({
      where: { key: s.key },
      update: { description: s.description },
      create: { key: s.key, value: s.value as never, description: s.description },
    });
  }

  // -------------------------------------------------------------------------
  // Refund rules
  // -------------------------------------------------------------------------
  const refundSeed: Array<{ code: string; label: string; trigger: string; refundPercent: number; advancePercent?: number }> = [
    { code: "cancel_before_72h", label: "Cancel 72h+ before (full refund)", trigger: "cancel_before_72h", refundPercent: 100 },
    { code: "cancel_before_48h", label: "Cancel 48h-72h before (50%)", trigger: "cancel_before_48h", refundPercent: 50 },
    { code: "cancel_before_24h", label: "Cancel 24h-48h before (25%)", trigger: "cancel_before_24h", refundPercent: 25 },
    { code: "cancel_after_24h", label: "Cancel under 24h (no refund)", trigger: "cancel_after_24h", refundPercent: 0 },
    { code: "vendor_cancelled", label: "Vendor cancellation (full refund)", trigger: "vendor_cancelled", refundPercent: 100 },
  ];

  // Managed plans: refund of the booking amount by notice before the first event day.
  const planRefundSeed = [
    { code: "plan_cancel_30_days", label: "30+ days before: full refund of the booking amount", refundPercent: 100, minHoursBefore: 30 * 24 },
    { code: "plan_cancel_7_days", label: "7–30 days before: 50% of the booking amount refunded", refundPercent: 50, minHoursBefore: 7 * 24 },
    { code: "plan_cancel_late", label: "Under 7 days before: booking amount is not refunded", refundPercent: 0, minHoursBefore: 0 },
  ];
  for (const r of planRefundSeed) {
    await prisma.refundRule.upsert({
      where: { code: r.code },
      update: { label: r.label, trigger: "plan_cancel", refundPercent: r.refundPercent, metadata: { minHoursBefore: r.minHoursBefore }, isActive: true },
      create: { code: r.code, label: r.label, trigger: "plan_cancel", refundPercent: r.refundPercent, metadata: { minHoursBefore: r.minHoursBefore }, isActive: true },
    });
  }

  for (const r of refundSeed) {
    await prisma.refundRule.upsert({
      where: { code: r.code },
      update: { label: r.label, trigger: r.trigger, refundPercent: r.refundPercent, advancePercent: r.advancePercent ?? null, isActive: true },
      create: { code: r.code, label: r.label, trigger: r.trigger, refundPercent: r.refundPercent, advancePercent: r.advancePercent ?? null, isActive: true },
    });
  }

  // -------------------------------------------------------------------------
  // Subscription plans
  // -------------------------------------------------------------------------
  const planSeed: Array<{ code: string; name: string; price: number; entitlements: unknown }> = [
    { code: "free", name: "Free", price: 0, entitlements: { featured: false, maxPackages: 3 } },
    { code: "growth", name: "Growth", price: 5000, entitlements: { featured: true, maxPackages: 20 } },
    { code: "pro", name: "Pro", price: 15000, entitlements: { featured: true, maxPackages: 100 } },
  ];

  for (const p of planSeed) {
    await prisma.subscriptionPlan.upsert({
      where: { code: p.code },
      update: { name: p.name, priceAmount: pkr(p.price), entitlements: p.entitlements as never },
      create: { code: p.code, name: p.name, priceAmount: pkr(p.price), entitlements: p.entitlements as never },
    });
  }

  // =========================================================================
  // Demo data below: passwordless accounts, vendors and packages. Never on the
  // live site (anyone could sign up as admin@mehflix.pk and take over).
  // =========================================================================
  if (!demoSeedAllowed()) {
    console.log("Reference data seeded. Demo data SKIPPED (NODE_ENV=production; set SEED_DEMO=true only on staging).");
    return;
  }

  // Demo full-management fee (Rs 25,000). On production a super admin sets the real one.
  await prisma.platformSetting.upsert({
    where: { key: "management_fee_minor" },
    update: {},
    create: { key: "management_fee_minor", value: 2_500_000, description: "Fixed full-management fee in paisa." },
  });

  // -------------------------------------------------------------------------
  // Accounts
  // -------------------------------------------------------------------------
  await upsertAccount("admin@mehflix.pk", "Mehflix Admin", Role.super_admin);
  await upsertAccount("reviewer@mehflix.pk", "Mehflix Reviewer", Role.reviewer);
  // Mehflix team member who handles customer plans and runs events.
  const coordinatorId = await upsertAccount("coordinator@mehflix.pk", "Ayesha (Mehflix team)", Role.coordinator);
  await prisma.user.update({ where: { id: coordinatorId }, data: { phone: "+923001234567" } }).catch(() => undefined);
  const customerId = await upsertAccount("customer@mehflix.pk", "Demo Customer", Role.customer);
  const memberId = await upsertAccount("member@mehflix.pk", "Demo Team Member", Role.customer);
  const venueOwnerId = await upsertAccount("owner.venue@mehflix.pk", "Skyline Venues", Role.vendor);
  const soundOwnerId = await upsertAccount("owner.sound@mehflix.pk", "Pulse Sound & Lights", Role.vendor);
  const decorOwnerId = await upsertAccount("owner.decor@mehflix.pk", "Royal Stage & Decor", Role.vendor);
  const cateringOwnerId = await upsertAccount("owner.catering@mehflix.pk", "Spice Route Catering", Role.vendor);
  // A second vendor per category, so the team always has a replacement to suggest.
  const venue2OwnerId = await upsertAccount("owner.venue2@mehflix.pk", "Margalla Marquee", Role.vendor);
  const sound2OwnerId = await upsertAccount("owner.sound2@mehflix.pk", "Echo Audio Works", Role.vendor);
  const decor2OwnerId = await upsertAccount("owner.decor2@mehflix.pk", "Gul Mehndi Decor", Role.vendor);
  const catering2OwnerId = await upsertAccount("owner.catering2@mehflix.pk", "Dastarkhwan Caterers", Role.vendor);

  // -------------------------------------------------------------------------
  // Demo company + team membership
  // -------------------------------------------------------------------------
  const company = await prisma.company.upsert({
    where: { slug: "demo-events-co" },
    update: {},
    create: {
      ownerUserId: customerId,
      name: "Demo Events Co",
      slug: "demo-events-co",
      cityId: islamabad.id,
      isVerified: true,
    },
  });
  await prisma.companyMember.upsert({
    where: { companyId_userId: { companyId: company.id, userId: memberId } },
    update: { role: CompanyMemberRole.admin, status: CompanyMemberStatus.active },
    create: { companyId: company.id, userId: memberId, role: CompanyMemberRole.admin, status: CompanyMemberStatus.active },
  });

  // -------------------------------------------------------------------------
  // Vendors
  // -------------------------------------------------------------------------
  const vendorSeed = [
    {
      ownerUserId: venueOwnerId,
      category: "venues",
      subtype: "banquet_hall",
      cityId: islamabad.id,
      businessName: "Skyline Grand Hall",
      slug: "skyline-grand-hall",
      description: "Premium banquet hall in the heart of Islamabad for up to 450 guests.",
      phone: "+923001110001",
      tier: TrustTier.trusted,
      ratingAvg: "4.70",
      ratingCount: 38,
      fields: { capacity: 450, indoor: true, parking: true },
    },
    {
      ownerUserId: soundOwnerId,
      category: "sound_lights",
      subtype: "pa_system",
      cityId: rawalpindi.id,
      businessName: "Pulse Sound & Lights",
      slug: "pulse-sound-lights",
      description: "Concert-grade PA systems, lighting and stage audio engineering.",
      phone: "+923001110002",
      tier: TrustTier.verified,
      ratingAvg: "4.50",
      ratingCount: 12,
      fields: { wattage: 20000 },
    },
    {
      ownerUserId: decorOwnerId,
      category: "stage_decor",
      subtype: "stage",
      cityId: islamabad.id,
      businessName: "Royal Stage & Decor",
      slug: "royal-stage-decor",
      description: "Stage design, florals and themed decor for corporate and live events.",
      phone: "+923001110003",
      tier: TrustTier.verified,
      ratingAvg: "4.30",
      ratingCount: 9,
      fields: {},
    },
    {
      ownerUserId: cateringOwnerId,
      category: "catering",
      subtype: "buffet",
      cityId: rawalpindi.id,
      businessName: "Spice Route Catering",
      slug: "spice-route-catering",
      description: "Corporate buffets and live stations with Pakistani and continental menus.",
      phone: "+923001110004",
      tier: TrustTier.verified,
      ratingAvg: "4.60",
      ratingCount: 21,
      fields: { cuisine: "Pakistani" },
    },
    {
      ownerUserId: venue2OwnerId,
      category: "venues",
      subtype: "banquet_hall",
      cityId: islamabad.id,
      businessName: "Margalla Marquee",
      slug: "margalla-marquee",
      description: "Garden marquee at the foot of the Margalla Hills for up to 600 guests.",
      phone: "+923001110005",
      tier: TrustTier.verified,
      ratingAvg: "4.40",
      ratingCount: 17,
      fields: { capacity: 600, indoor: false, parking: true },
    },
    {
      ownerUserId: sound2OwnerId,
      category: "sound_lights",
      subtype: "pa_system",
      cityId: rawalpindi.id,
      businessName: "Echo Audio Works",
      slug: "echo-audio-works",
      description: "PA, DJ sound and wedding lighting for halls and lawns.",
      phone: "+923001110006",
      tier: TrustTier.verified,
      ratingAvg: "4.20",
      ratingCount: 8,
      fields: { wattage: 12000 },
    },
    {
      ownerUserId: decor2OwnerId,
      category: "stage_decor",
      subtype: "stage",
      cityId: islamabad.id,
      businessName: "Gul Mehndi Decor",
      slug: "gul-mehndi-decor",
      description: "Mehndi stages, florals and colourful wedding decor.",
      phone: "+923001110007",
      tier: TrustTier.verified,
      ratingAvg: "4.40",
      ratingCount: 14,
      fields: {},
    },
    {
      ownerUserId: catering2OwnerId,
      category: "catering",
      subtype: "buffet",
      cityId: rawalpindi.id,
      businessName: "Dastarkhwan Caterers",
      slug: "dastarkhwan-caterers",
      description: "Wedding and family buffets with live BBQ and desi menus.",
      phone: "+923001110008",
      tier: TrustTier.verified,
      ratingAvg: "4.50",
      ratingCount: 26,
      fields: { cuisine: "Pakistani" },
    },
  ] as const;

  const vendors: Record<string, string> = {};
  for (const v of vendorSeed) {
    const vendor = await prisma.vendor.upsert({
      where: { slug: v.slug },
      update: {
        businessName: v.businessName,
        description: v.description,
        phone: v.phone,
        trustTier: v.tier,
        verificationStatus: VerificationStatus.approved,
      },
      create: {
        ownerUserId: v.ownerUserId,
        categoryId: categories[v.category],
        subtypeId: subtypes[v.subtype] ?? null,
        cityId: v.cityId,
        businessName: v.businessName,
        slug: v.slug,
        description: v.description,
        phone: v.phone,
        phoneVerifiedAt: new Date(),
        fields: v.fields as never,
        trustTier: v.tier,
        verificationStatus: VerificationStatus.approved,
        ratingAvg: v.ratingAvg,
        ratingCount: v.ratingCount,
        commissionBps: DEMO_COMMISSION_BPS,
        commissionSetAt: new Date(),
      },
    });
    vendors[v.slug] = vendor.id;
  }
  // Demo vendors seeded before commissions existed get one, so they stay live.
  // A commission an admin has already set is never overwritten.
  await prisma.vendor.updateMany({
    where: { slug: { in: vendorSeed.map((v) => v.slug) }, commissionBps: null },
    data: { commissionBps: DEMO_COMMISSION_BPS, commissionSetAt: new Date() },
  });

  // -------------------------------------------------------------------------
  // Packages (fixed ids for idempotency)
  // -------------------------------------------------------------------------
  const packageSeed = [
    {
      id: "22222222-2222-4222-8222-222222222201",
      vendor: "skyline-grand-hall",
      name: "Grand Banquet Hall (Full Day)",
      pricingMode: PricingMode.fixed,
      price: 220000,
      capacity: 450,
    },
    {
      id: "22222222-2222-4222-8222-222222222202",
      vendor: "skyline-grand-hall",
      name: "Garden Marquee (Evening)",
      pricingMode: PricingMode.fixed,
      price: 150000,
      capacity: 320,
    },
    {
      id: "22222222-2222-4222-8222-222222222203",
      vendor: "pulse-sound-lights",
      name: "Concert Sound + Light Package",
      pricingMode: PricingMode.fixed,
      price: 180000,
      capacity: null,
    },
    {
      id: "22222222-2222-4222-8222-222222222204",
      vendor: "royal-stage-decor",
      name: "Stage & Floral Decor",
      pricingMode: PricingMode.fixed,
      price: 120000,
      capacity: null,
    },
    {
      id: "22222222-2222-4222-8222-222222222205",
      vendor: "spice-route-catering",
      name: "Corporate Buffet (up to 200 guests)",
      pricingMode: PricingMode.fixed,
      price: 350000,
      capacity: 200,
    },
    {
      id: "22222222-2222-4222-8222-222222222206",
      vendor: "margalla-marquee",
      name: "Garden Marquee (Evening)",
      pricingMode: PricingMode.fixed,
      price: 180000,
      capacity: 600,
    },
    {
      id: "22222222-2222-4222-8222-222222222207",
      vendor: "echo-audio-works",
      name: "Wedding Sound + DJ",
      pricingMode: PricingMode.fixed,
      price: 90000,
      capacity: null,
    },
    {
      id: "22222222-2222-4222-8222-222222222208",
      vendor: "gul-mehndi-decor",
      name: "Mehndi Stage & Florals",
      pricingMode: PricingMode.fixed,
      price: 100000,
      capacity: null,
    },
    {
      id: "22222222-2222-4222-8222-222222222209",
      vendor: "dastarkhwan-caterers",
      name: "Wedding Buffet (up to 300 guests)",
      pricingMode: PricingMode.fixed,
      price: 420000,
      capacity: 300,
    },
  ] as const;

  for (const p of packageSeed) {
    await prisma.package.upsert({
      where: { id: p.id },
      update: {
        name: p.name,
        pricingMode: p.pricingMode,
        priceAmount: pkr(p.price),
        capacity: p.capacity,
        isActive: true,
      },
      create: {
        id: p.id,
        vendorId: vendors[p.vendor],
        name: p.name,
        pricingMode: p.pricingMode,
        priceAmount: pkr(p.price),
        capacity: p.capacity,
        minGuests: p.capacity ? Math.round(p.capacity * 0.4) : null,
        maxGuests: p.capacity,
        isActive: true,
      },
    });
  }

  console.log("Seed complete.");
  console.log("  accounts: admin@mehflix.pk, reviewer@mehflix.pk, customer@mehflix.pk, member@mehflix.pk");
  console.log("  vendors : skyline-grand-hall, pulse-sound-lights, royal-stage-decor, spice-route-catering,");
  console.log("            margalla-marquee, echo-audio-works, gul-mehndi-decor, dastarkhwan-caterers");
  console.log("  cities  : islamabad, rawalpindi (launch)");
  console.log("  launch categories: " + categorySeed.map((c) => c.slug).join(", "));
  console.log("  launch event types: " + eventTypeSeed.map((e) => e.code).join(", "));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
