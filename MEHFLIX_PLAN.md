# MEHFLIX Architecture and Delivery Plan

**Status:** Implementation started. Milestone 1 (Trusted Core) foundation is in progress: pnpm monorepo, `packages/shared`, Supabase auth slice in the API, the reconciled 46-model schema, squashed init + security/RLS migrations, and launch seed data are complete. Domain modules (vendors, events/sessions, quote requests, admin) are next.
**Model naming:** The generic session concept replaces wedding-only "functions". `event_functions` is `event_sessions`; `booking_events` is `booking_state_events`.

## 1. Current repository baseline

- The legacy JavaFX application has been removed. The repository is now a pnpm monorepo with `api/`, `packages/shared/`, and `supabase/`.
- `api/` uses Express, TypeScript, Prisma, Zod, and PostgreSQL (Supabase locally). The schema has been rewritten from the venue-oriented model to the event-centric 46-model schema with dynamic categories, event types, sessions, companies/teams, and quote requests.
- Auth uses Supabase Auth (email/password + phone OTP) with ES256/JWKS token verification in the API; storage is Supabase Storage; RLS, exclusion constraints, and state-machine triggers live in a hand-written security migration.
- Web (`apps/web`, Next.js) and mobile (`apps/mobile`, React Native/Expo) remain planned; neither exists yet.

## 2. Assumptions to validate

1. **Product model:** An event is the customer’s central planning object. It belongs to a customer or company and contains one or more **sessions** (a generic day/part of an event, replacing wedding-only "functions"). Customers send quote requests per session to multiple vendors; quotes, inquiries, and bookings attach to a session.
2. **One shared backend:** Web and mobile will call the same authenticated API; clients will not contain business rules or privileged credentials.
3. **Existing API as starting point (approved):** Keep `api/` as the business-logic service.
4. **Supabase platform (approved):** Use Supabase Auth, PostgreSQL, Storage, and RLS; use local Supabase for development/testing so auth, storage, and policies can be exercised locally.
5. **Prisma remains the data layer:** Use Prisma for typed queries and versioned migrations, plus reviewed SQL migrations where Prisma cannot express PostgreSQL exclusion constraints, RLS policies, or required extensions.
6. **Monorepo tooling (approved):** Use pnpm workspaces and keep the API in `api/` initially.
7. **Booking model (approved):** One vendor per booking; accepted/paid timed intervals reserve availability. Multiple vendors for an event function create separate bookings.
8. **Money and time:** Store integer amounts in the smallest currency unit (paisa for PKR), with an ISO currency code. Store instants in UTC and retain the IANA timezone for event-local display and business rules.
9. **Configurable marketplace data:** Cities, categories, subtypes, category-specific fields, event types, event-type category suggestions, and event-type checklists are all database records. Launch with Islamabad/Rawalpindi and enable **Venues, Sound & Lights, Stage & Decor, and Catering** first; Entertainers, Photo & Video, Security & Staffing, and Rentals exist but stay disabled until enabled in data.
10. **Launch market (approved):** Pakistan, PKR, English, and `Asia/Karachi` are initial defaults. Keep currency explicit to permit future multi-currency support.
11. **Trust tiers:** Separate listing eligibility from verification workflow: LISTED (phone-verified, visibly unverified, no bookings), VERIFIED (documents approved; can transact), TRUSTED (verified with completed on-platform events and good reviews). Suspension hides a vendor; rejection and needs-more-info support resubmission.
12. **Revenue:** Initial model is vendor subscriptions and featured placement stored as data. A configurable commission may be represented but is not charged until Milestone 3.
13. **Payments:** Milestone 2 uses a provider-neutral stub and ledger model. No real advance hold, refunds, or gateway charge can be promised until a gateway is integrated in Milestone 3.
14. **Messaging/notifications:** **In-app chat is the primary customer/vendor messaging channel** (confirmed; it is not left out). Every status change also emits in-app notifications plus email and WhatsApp deep links. WhatsApp Business API integration remains optional; deep links are the launch default.
15. **Team and scope:** Plan for one developer and a modular monolith; do not introduce microservices, Redis, or a dedicated search cluster at launch.
16. **Design defaults (approved):** Proceed with the palette and font proposal below, subject to accessibility checks. All UI copy is translation-keyed from the start; Urdu/RTL is scheduled for Milestone 3.

## 3. Proposed architecture

```text
apps/web (Next.js App Router) ─────┐
                                   ├── packages/shared (Zod, types, constants, API client)
apps/mobile (React Native / Expo) ─┘                 │
                                                     ▼
                                      api (Express + TypeScript modular monolith)
                                       ├── Supabase Auth token verification
                                       ├── authorization and business workflows
                                       ├── Prisma typed queries + SQL migrations
                                       ├── Supabase Storage (private proof documents)
                                       ├── Resend (email)
                                       ├── WhatsApp deep-link/channel adapter
                                       └── Expo Push (mobile notifications)
                                                     │
                                                     ▼
                               Supabase PostgreSQL + RLS / Auth / Storage
```

### Trust and authorization boundaries

- Authenticate through Supabase Auth; the API validates access tokens and resolves the user's database-backed roles.
- Never accept role, vendor ownership, verification status, price, or booking state as authoritative from a client.
- Enable RLS on every user-accessible table and storage bucket. Policies use the authenticated user ID and database-backed role/ownership relations.
- Keep any Supabase service-role credential server-only and narrowly scoped. Normal user operations should run with the caller's identity/context so RLS remains effective.
- Restrict admin-only transitions to server-side authorization and record them in an append-only audit log.
- Validate request and response boundaries with shared Zod schemas. Normalize/limit user text and escape it when rendered; do not treat HTML stripping as a substitute for output encoding.

### Monorepo layout

```text
apps/
  web/                 Next.js App Router, TypeScript, Tailwind
  mobile/              Expo + React Native, TypeScript
api/                   Express REST API and business logic
packages/
  shared/              Zod schemas, inferred types, constants, API client
prisma/ or api/prisma/ Versioned schema and migrations
supabase/              Local config, SQL policies, storage config, seed data
docs/                  Architecture, schema, API, operations
```

Keep module boundaries inside the API for auth, vendors, events, bookings, payments, notifications, and verification. Use PostgreSQL full-text search, indexes, ISR/CDN caching, and a simple scheduled-job runner; defer Redis, Typesense/Meilisearch, read replicas, and microservices until measured need.

## 4. Proposed schema outline

Use UUID primary keys and `created_at`/`updated_at` timestamps consistently. Names below are logical table names; exact column names and normalization will be finalized in the schema review before implementation.

| Table | Purpose and key relationships |
|---|---|
| `users` | Application identity linked to `auth.users`; account state, verified phone/email state, and soft deletion. User-editable profile fields do not include privileged roles. |
| `roles` / `user_roles` | Database-managed roles. Customer/vendor accounts use the approved exclusive role model; admin access is split into reviewer and super-admin permissions and is never self-assigned. |
| `profiles` | Public/display and preference fields, keyed by user; private account data is separated from public vendor information. |
| `cities` | Admin-managed city/region records, launch-enabled state, and normalized search labels; adding a city requires data changes, not a deploy. |
| `vendor_categories` | Admin-managed category name, slug, active state, launch visibility, and display metadata. |
| `vendor_subtypes` | Admin-managed subtype belonging to a category; no code change required to add one. |
| `category_field_definitions` | Category-specific JSONB field schema, validation/display metadata, and version; new fields are data-driven and validated without a code deploy. |
| `vendors` | Business profile, owner, category/subtype, city, JSONB field values, phone verification, listing/trust tier, verification workflow state, suspension state, ranking inputs, and soft deletion. |
| `vendor_documents` | Private Storage object path, owner/vendor, document kind, content metadata, secure duplicate-detection fingerprint where lawful, review status, and retention/deletion metadata. Never expose a public object URL. |
| `verification_events` | Status history and submitted/reviewed timestamps, reviewer, canned/custom reason, information request, and acting user. |
| `packages` | Vendor offerings, fixed-price vs. quote mode, description, integer price amount/currency, capacity, seasonal price rules, and active/soft-delete state. |
| `vendor_media` | Gallery object metadata and sort order; distinct from private verification documents. |
| `availability` | Vendor availability/blackout intervals with explicit timezone interpretation and indexed time ranges. |
| `events` | Customer-owned central event plan, title, state, soft deletion, and timestamps. |
| `event_functions` | One event’s mehndi/barat/walima/concert or other function; each has its own date/time, city, venue/location, guest count, timezone, and vendors through transactions. |
| `event_shortlists` | Event-function/vendor or package shortlist with ownership derived from the event’s customer. |
| `inquiries` | Customer-to-vendor/package request attached to an event function, message, lifecycle state, and idempotency key. Contact details remain masked publicly and unlock only after the allowed inquiry step. |
| `quotes` | Vendor quote for an inquiry/function, with itemized amount/currency, expiry, terms, and accepted/rejected state; accepting a valid quote transactionally creates a booking. |
| `bookings` | Customer, vendor, event function, optional package/quote, event time range, timezone, state, agreed integer amount/currency snapshot, idempotency key, and soft deletion. |
| `booking_events` | Append-only state transition history, actor, reason, and timestamp; supports enforcing and auditing the state machine. |
| `payments` | Booking, provider-neutral reference, advance amount/currency, status, and unique idempotency/provider event identifiers. Stub provider in Milestone 2. |
| `ledger_entries` | Immutable debit/credit entries for advances, fees, refunds, and eventual payouts; no real settlement until gateway integration. |
| `refunds` | Refund request/decision, rule snapshot, amount, payment reference, and idempotency data. Rules are configurable; exact policy remains open. |
| `reviews` | One review per completed booking, author/vendor, rating, text, and moderation state. Both vendor completion and customer confirmation are required before review eligibility. |
| `favourites` | Customer/vendor relation with a unique pair constraint. |
| `disputes` | Booking dispute, reason/evidence references, status, assigned reviewer, and resolution history. |
| `notifications` | In-app recipient, type, payload, read/delivery state, and timestamps; email/push delivery is handled asynchronously. |
| `audit_logs` | Append-only actor/action/target/change metadata for admin and sensitive workflow actions. |
| `conversations` / `messages` | In-app customer/vendor messages, with participant-only RLS, bounded pagination, contact-unlock policy, abuse controls, and notification events. |
| `subscription_plans` / `vendor_subscriptions` | Data-driven vendor subscription tiers, entitlements, featured-placement status, periods, and lifecycle. |
| `idempotency_keys` | Durable, scoped request keys and resulting resource references for booking, quote, and payment writes. |

### Core ER relationships

```mermaid
erDiagram
    USERS ||--|| PROFILES : has
    USERS ||--o{ USER_ROLES : assigned
    USERS ||--o{ VENDORS : owns
    USERS ||--o{ EVENTS : plans
    CITIES ||--o{ VENDORS : located_in
    CITIES ||--o{ EVENT_FUNCTIONS : hosted_in
    VENDOR_CATEGORIES ||--o{ VENDOR_SUBTYPES : contains
    VENDOR_CATEGORIES ||--o{ CATEGORY_FIELD_DEFINITIONS : defines
    VENDOR_CATEGORIES ||--o{ VENDORS : classifies
    VENDOR_SUBTYPES ||--o{ VENDORS : specializes
    VENDORS ||--o{ VENDOR_DOCUMENTS : submits
    VENDORS ||--o{ VERIFICATION_EVENTS : reviewed_through
    VENDORS ||--o{ PACKAGES : offers
    VENDORS ||--o{ AVAILABILITY : defines
    EVENTS ||--|{ EVENT_FUNCTIONS : contains
    EVENT_FUNCTIONS ||--o{ EVENT_SHORTLISTS : shortlists
    EVENT_FUNCTIONS ||--o{ INQUIRIES : requests
    INQUIRIES ||--o{ QUOTES : receives
    EVENT_FUNCTIONS ||--o{ BOOKINGS : books
    VENDORS ||--o{ BOOKINGS : fulfills
    BOOKINGS ||--o{ BOOKING_EVENTS : records
    BOOKINGS ||--o{ PAYMENTS : paid_by
    PAYMENTS ||--o{ LEDGER_ENTRIES : posts
    BOOKINGS ||--o| REVIEWS : may_receive
    BOOKINGS ||--o{ DISPUTES : may_have
```

The implementation schema will add foreign-key fields, unique/check constraints, indexes, RLS policy coverage, and Storage ownership rules to this logical ER view. `auth.users` is Supabase-managed and is referenced by the application identity table.

### Critical database invariants

- **Double booking:** Use a PostgreSQL GiST exclusion constraint over vendor ID and overlapping event-time ranges for conflict-bearing booking states, backed by `btree_gist`. Create the booking and related records in a transaction; translate constraint conflicts into a stable API conflict response. Accepted/paid bookings reserve; request/hold expiry behavior must be explicit and tested.
- **Role escalation:** Clients cannot insert/update privileged role assignments or vendor verification fields. RLS and server authorization must check database-backed roles, not client-supplied metadata.
- **RLS coverage:** Enable deny-by-default RLS on every exposed table and Storage bucket. Test SELECT/INSERT/UPDATE/DELETE boundaries. Public profile reads may include phone-verified LISTED vendors with an explicit unverified label; only VERIFIED/TRUSTED vendors can receive inquiries/quotes/bookings. Suspended or rejected vendors cannot transact or appear in eligible search results.
- **Verification:** Keep the workflow `draft → submitted → under_review → approved | rejected | needs_more_info`; rejected vendors can resubmit. Enforce transitions in the database and server. Only admin-reviewer/super-admin actions can change review state. Signed document URLs are short-lived and admin-authorized.
- **Trust tiers:** LISTED requires phone verification and cannot transact; VERIFIED requires approved evidence; TRUSTED additionally requires completed on-platform events and good reviews. Recalculate trust/ranking only from persisted, eligible booking/review data.
- **Booking paths:** Fixed-price package instant booking and custom quote flow (`inquiry → vendor quote → customer accepts → booking`). Canonical booking states are `requested → accepted → paid → completed`, plus `cancelled`, `rejected`, and `expired`; quote acceptance creates the booking transactionally. Every write is idempotent and transitions are checked in both server and database.
- **Idempotency:** Durable unique request keys scoped to user and operation prevent duplicate quote, booking, and payment writes on retries.
- **Reviews:** Unique booking relation; vendor marks completion, customer confirms, and only then may the customer review. Enforce ownership, one-review-per-booking, and moderation state.
- **Payments and ledger:** Model configurable 10–20% advance and refund rules as data, and record immutable ledger entries. Milestone 2 is a stub only; do not claim funds are held or released until a real gateway and settlement flow exist.
- **Privacy and contact leakage:** Public responses contain minimal fields. Contact details remain hidden on public vendor pages and unlock only after the allowed inquiry step. Reviews, verified badges, and ranking signals must derive from on-platform activity.
- **Duplicate detection and moderation:** Flag potential duplicate vendor applications using carefully protected matching signals (for example, keyed fingerprints rather than broadly exposed raw ID values), and provide canned rejection reasons, a dispute queue, and a 48-hour verification target.
- **Data quality:** Check constraints for nonnegative prices, valid ratings, date ranges, allowed status transitions, explicit currencies, and event/function ownership.
- **Search and pagination:** Use PostgreSQL full-text search and indexes on category/subtype, city, enabled state, price, capacity, ratings, and availability. Every list endpoint is paginated with a bounded maximum.

## 5. Design system proposal

### Palette

| Token | Proposed value | Use |
|---|---|---|
| Plum | `#4B1938` | Brand, navigation, primary text accents |
| Warm cream | `#FFF8F0` | Main page background |
| Soft white | `#FFFFFF` | Cards and form surfaces |
| Celebration gold | `#C99A3B` | Highlights and decorative accents |
| Coral | `#E87562` | Secondary action and celebratory emphasis |
| Ink | `#28212A` | Body text |
| Muted mauve | `#746873` | Secondary text and borders |

Check text/background contrast and interaction states against WCAG AA before shipping; gold and coral are accents, not default small-text colors.

### Typography and interaction

- **Headings:** Playfair Display, for an editorial, celebratory feel.
- **Body/UI:** DM Sans, for readable responsive interfaces.
- Use warm photography, rounded cards, restrained shadows, clear spacing, and short reduced-motion-aware transitions.
- Establish semantic color/spacing/radius tokens, light theme first, and dark-mode-ready token names.
- Keep all UI text in translation files from day one; ship English initially and wire Urdu/RTL in Milestone 3.
- Optimize for mobile-first, low-bandwidth use. Include keyboard/focus states, labels, accessible names, loading skeletons, empty/error states, and responsive layouts.
- Measure WCAG AA contrast and target Lighthouse 90+ on agreed launch pages.

## 6. Milestones and exit gates

Build each milestone in the order **schema/migrations → server logic/tests → UI**. Do not treat UI controls as security enforcement. Work autonomously within an approved milestone, report at its exit gate, and do not start the next milestone before the gate passes.

### Milestone 1 — Trusted Core (foundation and supply side)

- **Foundation:** pnpm monorepo, CI (lint/typecheck/tests), shared package, Sentry, structured logger, consistent error format, `.env.example`, README, modular API boundaries, theme tokens, and translation keys.
- **Schema first:** Complete and approve the full schema/ERD before implementation; this plan records the logical table scope and core relationships. Then create versioned/reversible migrations, local seed data, cities/categories/subtypes/field definitions, and claimable admin-created vendor profiles.
- **Auth and access:** Supabase phone OTP and email auth, server-only roles, reviewer/super-admin permission split, deny-by-default RLS on all tables and Storage, rate limits, CAPTCHA, and shared Zod validation.
- **Supply side:** Vendor onboarding, LISTED/VERIFIED/TRUSTED tiers, private proof uploads and signed URLs, gallery, profile, fixed/quote packages, seasonal pricing, and availability calendar.
- **Admin:** Verification queue and filters, signed-URL document viewer, canned approve/reject/needs-info flows, audit log, user/vendor management, cities/categories/fields management, duplicate flags, and a 48-hour review target.
- **Notifications and contact:** In-app notifications, email, WhatsApp deep links/channel abstraction, and approved in-app conversations; status changes notify affected users.
- **Exit gate (automated tests):**
  - Customer A cannot read or edit Customer B’s private data.
  - Users cannot grant themselves vendor/admin/reviewer privileges; vendors cannot approve themselves.
  - Every allowed and forbidden verification transition behaves correctly.
  - A vendor cannot read another vendor’s private documents.
  - A new city/category/subtype/field configuration can be enabled without a code change.

### Milestone 2 — Demand and transactions

- Public SEO vendor pages with ISR, indexed/paginated filters, event and function planning, and event shortlists.
- Instant booking and inquiry → quote → customer acceptance; booking inbox/history and scheduled expiry/reminder jobs.
- Canonical booking state machine, database overlap constraint, transactional/idempotent writes, and booking event history.
- Provider-neutral payment stub, configurable advance/refund policy model, ledger, and no real settlement yet.
- Vendor earnings summary, completion confirmation, reviews/moderation, and dispute queue.
- **Exit gate (automated tests):**
  - 50 simultaneous bookings for one vendor and overlapping date/time: exactly one succeeds.
  - Repeated request with the same idempotency key creates no duplicate resource or ledger entry.
  - Every allowed and forbidden booking transition behaves correctly.
  - Review on a non-completed/unconfirmed booking and a second review on one booking are rejected.
  - LISTED vendors may appear with an unverified label but cannot transact; suspended/rejected vendors never appear publicly, and only VERIFIED/TRUSTED vendors can be booked.

### Milestone 3 — Launch and growth

- Subscriptions/featured placement; select and integrate a real payment gateway (for example, JazzCash, Easypaisa, or cards), commission, advance holds, refunds, and vendor payouts.
- Urdu/RTL, ranking from trust tier/reviews/response time/completed events, and admin marketplace analytics.
- Performance/accessibility, SEO, backup/restore test, dependency scan, full RLS/security audit, and privacy/soft-delete verification.
- Expo mobile app reusing shared schemas and API client; push notifications and same-backend browse/inquiry/booking.
- Dark mode if time allows, using existing tokens.
- **Exit gate:** security audit clean, restore test passed, Lighthouse 90+ on key pages, real gateway test-mode round trip succeeds, and mobile can browse/inquire/book against the same backend.

## 7. Cross-cutting implementation and operations

- **Validation:** Shared Zod schemas at client UX boundaries and all server inputs; server remains authoritative.
- **Errors/logging:** Stable error envelope with request/correlation ID, structured server logs, and no stack traces or secrets in client responses.
- **Monitoring:** Add Sentry or an equivalent error tracker after selecting deployment/environment policy; redact personal data and tokens.
- **Abuse prevention:** Rate-limit signup, login, OTP, inquiry, and upload operations; add CAPTCHA/spam protection and bounded upload size/type checks. Avoid introducing a separate rate-limit service until measured need.
- **Uploads:** Generate server-side object names, inspect MIME/signature where feasible, enforce byte limits, use private buckets for evidence, issue short-lived signed URLs after authorization, and create resized gallery variants.
- **Migrations:** Versioned SQL/Prisma migrations with a documented rollback approach; test upgrade and rollback on disposable databases. Avoid `db push` as the production migration process.
- **Secrets:** `.env.example` contains names/placeholders only; credentials remain in local environment/deployment secret storage and never in client bundles.
- **Testing:** Unit tests for state machines and validation; integration tests for auth/RLS, uploads, verification, booking concurrency/idempotency, and reviews; end-to-end coverage for key flows. Test policy behavior against local Supabase/Postgres, not just mocks.
- **Privacy:** Soft-delete users/vendors/bookings as appropriate, define document retention and account-erasure rules, return minimal public fields, and avoid logging sensitive document content or personal data.
- **Contact protection:** Do not publish phone/email on public pages. Unlock contact via the approved inquiry path and derive reviews, badges, and ranking only from verified on-platform activity.
- **Search and jobs:** Start with PostgreSQL full-text search, suitable indexes, ISR/CDN caching, and a simple scheduled-job runner; defer Redis and external search engines until evidence justifies them.

## 8. Questions for approval

1. **Payment gateway:** Which gateway should be integrated in Milestone 3? No provider is needed for the Milestone 2 stub.
2. **Advance and refunds:** Confirm the advance percentage (suggested 10–20%) and refund/cancellation rules before implementing settlement logic.
3. **WhatsApp:** Use WhatsApp deep links only, or integrate the WhatsApp Business API? The plan includes in-app chat either way.
4. **Verification documents:** Which Pakistan-specific documents/IDs count as acceptable proof, and what retention/deletion rules apply? Do not collect sensitive identifiers until this is confirmed.
5. **Repository migration:** Should existing API/data be migrated with compatibility for current sample accounts, or is a clean development database acceptable?
