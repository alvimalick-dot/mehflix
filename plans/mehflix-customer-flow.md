# Blueprint: Mehflix customer section — managed marketplace, no demo mode

**Objective:** A visitor arrives, browses vendor profiles by category, builds **their plan** (any mix of
venue, catering, decor, …) and **sends it to the Mehflix team**. The team (not the vendor) prices it,
negotiates with the customer, books the vendors, and a team member runs the event. The customer never
contacts a vendor directly. Remove every "demo" path from the web app.

**Status:** DRAFT v3.1 (v3 + adversarial review fixes) — business model changed to *managed marketplace* (user decision 2026-12-09). Awaiting confirmation.
Visual version: `~/Desktop/Mehflix-Blueprint.html`.
**Scope:** customer section + the API it needs + a *minimal* team inbox so the flow can be tested.
The full **Team section** (coordinator desk) and the vendor-side changes are the next blueprint.
**Mode:** git present, `gh` not installed → branch per step (`bp/NN-name`), local merge after verification.

---

## How Mehflix works (business rules)

1. Customer browses vendors by category. Each profile shows what the vendor offers, photos, ratings,
   **availability calendar**, and a price shown according to category:
   | Category | Price shown | Example |
   |---|---|---|
   | Venue / farmhouse / hall | **Starting from** (place only; food and decor not included) | "From PKR 250,000 per event" |
   | Catering | **Range per head or per dish/menu** | "PKR 1,800 – 3,500 per head" |
   | Decor | **No price**, "Priced by our team" (minimal to elaborate) | "Price on request" |
   | Others (sound, photo, entertainers…) | Starting from, or on request (vendor chooses) | |
2. Customer adds any vendors to **My Plan** (one item or all), with notes per item ("floral stage, minimal").
   My Plan shows an **estimated range** (decor and other on-request items marked "to be priced").
3. Customer **sends the plan to Mehflix**. No vendor is contacted by the customer.
4. Mehflix team contacts the vendors, gets their approval and **cost price** (hidden from the customer),
   then sends the customer a **proposal** (Mehflix price per item + total, valid until a date).
5. Customer **negotiates with Mehflix only** (chat + counter-offer) → accepts.
6. Customer pays a **booking amount** to Mehflix. It protects vendors against last-minute cancellation
   (cancellation rules are data, shown before paying).
7. Team books the vendor slots; an **event manager** (team member) is assigned, and their name and number are shown to the customer.
8. After the event → customer reviews vendors and Mehflix.

**Mehflix earns:** the margin between the customer price and the vendor cost, plus kept booking amounts on late cancellation.

## Customer screens

```
GUEST (no login, plan kept in a signed cookie)
 1 Landing ─► 2 Browse category ─► 3 Vendor profile ─► 4 My Plan
   type/city/date   free on my date     offers, price, rating,   items, notes, guests,
                                        calendar, + Add to plan   estimate → "Send to Mehflix"
─────────────────────────── LOGIN GATE (phone OTP) ───────────────────────────
SIGNED IN
 5 Sign in ─► 6 Plan tracker ─► 7 Proposal ─► 8 Pay booking amount ─► 9 My event ─► 10 Review
             Sent → Reviewing →   Mehflix prices,   test payment until     event manager,
             Talking to vendors → chat with team,   gateway; cancellation   booked vendors,
             Proposal ready       counter / accept  rules shown              schedule, balance
```

## Decisions (user can overrule)

| # | Decision |
|---|---|
| D1 | All event types/categories enabled; visibility = `isActive && isLaunchEnabled`. |
| D2 | Vendor phone, WhatsApp and email are **never** shown to customers. Customer ↔ vendor chat is switched off for customers. |
| D3 | Vendor cost price, margin and vendor contact are **team-only** fields, never serialized to customer endpoints (tested). |
| D4 | "Free on my date" = vendor has no blackout and no confirmed booking that **PKT day**. |
| D5 | The proposal shows **price per item + total**. If a vendor declines, the team may propose an alternative; the customer must approve it in the proposal. |
| D6 | Booking amount = configurable % of the agreed total (platform setting, default 20%). Cancellation rules come from the existing refund-rules data. Payment stays a **stub labelled "Test payment"** until a gateway is integrated. |
| D7 | New role **`coordinator`** (team member) with its own API router `/api/team/*` and web area `/team/*`. Coordinators do **not** get reviewer powers (vendor documents, verification, refunds). `super_admin` can do both. |
| D10 | The old self-service tables/routes (`QuoteRequest`, `Inquiry`, `Quote`, customer `POST /bookings`, customer↔vendor `Conversation`) are **retired for customers** (staff-only or removed), not reused. |
| D11 | Bookings in the managed flow are created by staff directly as `accepted` (vendor already agreed by phone), with `agreedAmount` = the **customer** price; the vendor cost lives only in a team-only table. |
| D8 | `/ur` Urdu pages (mock-only) deleted now, rebuilt later. |
| D9 | A vendor-only account can't send plans; it sees "Use a customer account". |

## Invariants (every step)
`pnpm typecheck` · API tests · web build pass. From S6: `check-no-mock` passes. No invented data on any page.
No customer-facing API response contains vendor contact or cost fields (a test from S8 onward enforces this).

## Dependency graph & waves

```
W0  S0   commit WIP
W1  S1   all event types/categories (API data)              ┐
    S2   web foundation: types, loadOrError, no demo mode   │ parallel
    S7   API: category pricing + public calendar + date filter ┘
W2  S3   public pages real data (S2)    S4 host area real data (S2)
    S8   API: managed plans, coordinator role, managed bookings (S7 — both touch schema.prisma/migrations)
W3  S5a  partner real data (S4)   S5b admin real data (S2)   S9 landing (S1,S3)
    S8b  API: plan payment, cancellation, staff completion, Mehflix review (S8)
W4  S6   delete leftovers + guard (S3,S4,S5a,S5b)
    S10  browse + vendor profile + Add to plan (S3,S7,S9)
W5  S11  My Plan page, guest (S4,S10)
W6  S12  login gate + submit plan (S8,S11)
W7  S13  plan tracker + proposal + team chat (S12)
    S15  minimal team inbox at /team/plans (S2,S5b,S8b)
W8  S14  pay booking amount + My event (S13,S8b)
W9  S16  reviews + e2e + docs (S6,S14,S15)
```

**Schema ownership:** only S1, S7, S8, S8b change `schema.prisma`; they run in that order (S1 is seed/data only),
so migrations never collide.

---

## S0 — Commit current work
**Model:** default. Add `*.zip` to `.gitignore`; review the diff with the user; commit `feat(web): wire workspaces to API (pre-blueprint snapshot)`.

## S1 — Enable all event types and categories
**Model:** default · **Depends:** S0
`seed.ts`: launch wedding, private_party, university_event; add birthday, religious_gathering; enable entertainers,
photo_video, security_staffing, rentals; `metadata.defaultSessions` per type (wedding → Mehndi/Barat/Walima).
Config endpoints and `listVendors` filter `isActive && isLaunchEnabled`. `upsertEventType` keeps `metadata`. Tests.

## S2 — Web foundation
**Model:** strongest · **Depends:** S0
Move types from `lib/mock*.ts` to `lib/types/*`, real helpers to `lib/search-query.ts`, category copy to
`lib/content/categories.ts`. Add `loadOrError()` + `<LoadError>` beside `load()`. Remove `AUTH_MODE`
(`proxy.ts`, `load.ts`, `actions/host.ts:8,22`, `components/shell/workspace.tsx:72`) and `DataSourceBadge`.

## S3 / S4 / S5a / S5b / S6 — Replace demo data by area
**Model:** default
- **S3** `(public)/*` + `components/public/*` → `loadOrError` (S2).
- **S4** `/host` incl. show-day, call-sheets, `print/call-sheet`; owns `mock-host*.ts`, `mock-showday.ts`; empty `EventWizard` defaults (S2).
- **S5a** `/partner` → real data; delete `mock-partner.ts` (S4). **S5b** `/admin`; delete `mock-admin.ts` (S2).
- **S6** delete `/ur`, `components/urdu`, `lib/i18n-ur.ts` (D8), `lib/mock.ts`, `lib/mock-public.ts`, old `load()`;
  add `apps/web/scripts/check-no-mock.mjs` to web `typecheck` (S3, S4, S5a, S5b).

---

## S7 — API: category pricing, public calendar, date filter
**Model:** strongest · **Depends:** S0
Files: `schema.prisma` (+ migration), `packages/shared/src/{enums,vendor-schemas}.ts`, `vendor.routes.ts`, `vendor.service.ts`,
`vendor.serialize.ts`, web adapters `actions/partner.ts:213`, `lib/api/marketplace.ts:108`, `lib/api/partner.ts:156`, tests.
1. `PricingMode` add `starting_from`, `range`, `on_request`; **migrate `quote` → `on_request`** and stop accepting `quote`.
   `Package` add `priceMaxAmount BigInt?`, `priceUnit` (`per_event, per_head, per_dish, per_day`).
   Package route body uses the shared schema (remove inline enum at `vendor.routes.ts:66`).
   Rules: `starting_from` needs amount; `range` needs min ≤ max + unit; `on_request` has no amount.
2. Allowed modes per category in category `metadata.pricingModes` (venues → starting_from; catering → range; stage_decor → on_request).
3. Public vendor response gains `priceDisplay` { mode, from, to, unit }.
4. Public **`GET /api/vendors/:slug/calendar?month=YYYY-MM`**, registered before `router.use(authenticate)`; returns busy/free days only.
   Does not clash with the owner's `GET /:vendorId/availability`.
5. Search filters `eventType`, `date`, `categories` (inside `.extend` before `.refine`). **Busy day** (D4) = blackout, or a
   booking in `accepted|paid|completed` touching that PKT day (same statuses as the overlap constraint).
6. Tests per mode and per filter.

## S8 — API: managed plans, coordinator role, managed bookings
**Model:** strongest · **Depends:** S7
Files: `schema.prisma` + migrations, security SQL migration, new `api/src/modules/plans/*` and `api/src/modules/team/*`,
`middleware/auth.ts`, `packages/shared/src/enums.ts`, `booking.service.ts`, `booking.routes.ts`, `messaging/*`,
`vendor.serialize.ts`, tests.
1. **Role:** add `coordinator` to the `Role` enum in its **own migration** (`ALTER TYPE … ADD VALUE` can't share a
   transaction), to shared `ROLES`, and to the seed (`coordinator@mehflix.pk`). Add `POST /api/admin/users/:id/roles`
   (super_admin only) to grant it. SQL helper `is_coordinator()`; leave `is_staff()` unchanged.
2. **Tables:**
   - `PlanRequest`: eventId (required), customerUserId, status (`submitted, in_review, proposal_sent, negotiating, accepted, booked, completed, cancelled`), assignedCoordinatorId, eventManagerUserId, submittedAt, idempotencyKey unique.
   - `PlanItem`: planRequestId, vendorId, packageId?, categoryId, eventSessionId (required when the event has more than one session), customerNotes, vendorStatus (`pending, confirmed, declined, replaced`), replacesItemId?.
   - **`PlanItemCost`** (team-only, separate table): planItemId, vendorCostMinor, notes. Customers have no grant on it.
   - `Proposal` (version, status `sent, countered, accepted, expired, superseded`, totalMinor, validUntil, message) + `ProposalLine` (planItemId, priceMinor).
   - `PlanMessage` (customer ↔ team), `PlanStatusEvent` (append-only).
   - No server-side draft: the guest draft lives only in the `mf_plan` cookie.
3. **Security:** the API connects as `postgres` (RLS bypassed), so **ownership and assignment are enforced in the service
   layer** and tested over HTTP. Defence in depth: new tables get `ENABLE ROW LEVEL SECURITY`, explicit GRANTs and policies
   (`plan_is_accessible(id)`); add them to the RLS list in `api/tests/integration/db.test.ts:69`; DB isolation tests use the
   `SET LOCAL ROLE authenticated` pattern (`exit-gates.db.test.ts:156`).
4. **Customer API** `/api/plans`: `POST /plans/submit` takes the cookie payload and, in **one transaction** with an idempotency
   key, creates the Event, its sessions, the PlanRequest and the items. Also `GET /plans`, `GET /plans/:id` (no cost data),
   `POST /proposals/:id/counter`, `POST /proposals/:id/accept`, and plan messages.
5. **Team API** `/api/team/*` (`requireRole("coordinator","super_admin")`, own router): list/assign plans, set vendor status
   and cost, send a proposal, reply, assign the event manager, and mark booked.
6. **Managed bookings** (D11): new `createManagedBooking(tx, staffId, planItem)` inserts `Booking` rows directly as `accepted`.
   The state trigger only fires on UPDATE; the overlap constraint still blocks double booking. Each row gets
   `customerUserId` = the plan's customer, `agreedAmount` = `ProposalLine.priceMinor` and a new `planItemId`. Bookings with a
   plan are excluded from the 72-hour `requested` expiry job.
7. **Serialization split:** booking `serialize()` gets a customer view (no quote or cost) and a vendor view (no customer
   price). Public vendor data shows an **area instead of `addressLine`**, and `fields` are limited to keys defined in
   `CategoryFieldDefinition`. The messaging vendor summary no longer returns `ownerUserId`.
8. **Retire direct paths (D10):** customer `POST /bookings`, `/bookings/quote-requests`, `/bookings/quotes/:id/accept` and
   customer `POST /conversations` → 403 for customers.
9. **Leak test:** run as a customer against `/vendors`, `/vendors/:slug`, `/bookings`, `/plans/*` and `/conversations`, and
   assert that no vendor phone, email, WhatsApp, owner id, address or cost appears.
10. Notifications on submit, proposal, counter, accept and booked.

## S8b — API: plan payment, cancellation, completion, Mehflix review
**Model:** strongest · **Depends:** S8
Files: `schema.prisma` + migration, `payments.service.ts`, `payments.routes.ts`, `config.routes.ts`, `reviews.service.ts`, tests.
1. `Payment`, `LedgerEntry` and `Refund`: add nullable `planRequestId`, make `bookingId` nullable, and add a CHECK that
   **exactly one** is set.
2. `POST /api/plans/:id/pay`: the booking amount is `protected_advance_percent` (platform setting) × the accepted
   `Proposal.totalMinor`. It uses the stub provider, is idempotent, and posts ledger entries. When the team marks the plan
   booked, each booking is created `paid`.
3. `GET /api/config/refund-rules` (public). `POST /api/plans/:id/cancel` applies `RefundRule`. On a late cancellation the
   booking amount is kept (vendor compensation and Mehflix share go in the ledger).
4. Staff-only transition `paid → completed` (team marks the event done) next to the vendor's own.
5. `PlatformReview` table (plan × customer, rating, text) for "Rate Mehflix". Vendor reviews keep needing a `completed` booking.
6. Tests: payment exactly-once, cancellation amounts by rule, completion permissions, one platform review per plan.

---

## S9 — Landing page (customer)
**Model:** default · **Depends:** S1, S3
Hero "Plan your event. We handle the rest." + search (Event type · City · Date → Start planning) ·
category tiles · event-type chips · featured verified vendors · **How it works: Build your plan → Our team gets you the best price → We run your event** ·
Why Mehflix (verified vendors · one point of contact · an event manager on the day) · Become a vendor · footer.
Delete CueDesk tour and "Try the demo". No payment-protection claims while payment is a stub.

## S10 — Browse + vendor profile + "Add to my plan"
**Model:** default · **Depends:** S3, S7, S9
1. `/browse/[category]` and `/search`: cards with photo, rating, Verified, `priceDisplay` per category, "Free on 18 Feb".
2. Vendor profile: about, what they offer (packages with category pricing), gallery, ratings & reviews,
   **availability calendar** (S7), no contact details, **Add to my plan** (+ notes).
3. Guest plan stored in `mf_plan` cookie: httpOnly, Secure, SameSite=Lax, HMAC-signed, constant-time verify,
   zod-validated, ≤ 2 KB, has `planDraftId` uuid. Holds: type, city, date(s), guests, items [{vendorId, packageId?, notes}].

## S11 — My Plan page (guest)
**Model:** strongest · **Depends:** S4, S10
`/plan`: event type, date(s), city, guests; items grouped by category with remove/notes; sessions for multi-day
events (from `defaultSessions`); **estimate**: sum of starting/range prices × guests where per-head,
"to be priced by our team" for on-request items; empty categories suggest "Add catering?". Button **Send to Mehflix**.

## S12 — Login gate + submit plan
**Model:** strongest · **Depends:** S8, S11
1. Send to Mehflix signed out → `/sign-in?next=` (URL-encoded `/host/plans/submit`). Phone OTP first.
2. Harden `safeNext` (control chars, `new URL` origin check, prefix allowlist `/host`, `/plan`, `/search`, `/vendors`, `/browse`).
3. After `setSession`: "Send this plan to Mehflix?" → `POST /plans` + `submit` with `idempotencyKey = planDraftId`;
   delete cookie only on success; retry on failure. D9 for vendor-only accounts.
4. Land on the plan tracker.

## S13 — Plan tracker, proposal, chat with team
**Model:** default · **Depends:** S12
Rework `/host/quotes*` into `/host/plans` and `/host/plans/[id]`:
status timeline (Sent → Reviewing → Talking to vendors → Proposal ready → Agreed → Booked),
proposal card (per-item price + total, valid until, alternatives to approve), **Counter-offer** form,
**Accept**, chat with Mehflix team (replaces vendor inbox), notifications.

## S14 — Pay booking amount + My event
**Model:** default · **Depends:** S13, S8b
Checkout for the booking amount (D6) with cancellation rules shown, labelled "Test payment, no money is charged".
`/host/events/[id]` becomes **My event**: event manager card (name, phone), booked vendors (names, what, when, no vendor contact),
amount paid / remaining, checklist, schedule.

## S15 — Minimal team inbox (stopgap)
**Model:** default · **Depends:** S2, S5b, S8b
`/team/plans` (new web area; add `"/team": ["coordinator","super_admin"]` to `proxy.ts` and its matcher) for `coordinator|super_admin`: list plans, open one, set vendor status + cost per item, send
proposal, reply in chat, mark booked, assign event manager. Enough to run the customer flow end-to-end;
the full Team section is the next blueprint.

## S16 — Reviews, e2e, docs
**Model:** default · **Depends:** S6, S14, S15
After the event the customer reviews each booked vendor and Mehflix (team marks event completed).
Playwright: landing → browse → add 3 vendors → My Plan → OTP → submit → (team via `/team/plans`) proposal →
counter → new proposal → accept → test pay → My event → completed → review.
Update README / MEHFLIX_PLAN: managed model, all events, demo removed, payments stubbed.

---

## Next blueprints (not in this one)
| Item | Notes |
|---|---|
| **Team section** (`/team` coordinator desk) | Workload, vendor call log, cost sheets, margins, event-day run sheet |
| **Vendor section changes** | Vendors receive requests from Mehflix (not customers), confirm slots, see customer first name only |
| Real payments + vendor payouts | Gateway (JazzCash / Easypaisa / cards); payouts after the event |
| Reference photos in plan items | Storage + attachments |
| Urdu / RTL | Rebuilt on real data |

## Change log
- v3.1 — review fixes: staff-created managed bookings (D11), plan-level payments and cancellation (new S8b), coordinator role with its own router and no reviewer powers, cost in a team-only table, service-layer authorization (the API bypasses RLS), retired direct customer→vendor routes (D10), public calendar route `/vendors/:slug/calendar`, `quote`→`on_request`, S8 after S7 to avoid migration clashes.
- v1 self-service quote flow · v2 after adversarial review · **v3 managed marketplace** (customer → plan → Mehflix team → proposal → booking amount → event manager); dropped direct quote requests, contact unlock and customer↔vendor chat.
