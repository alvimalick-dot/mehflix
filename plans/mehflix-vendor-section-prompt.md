# Task: build the Mehflix **vendor section** (managed marketplace)

You are working in the Mehflix monorepo (`pnpm` workspace):
- `api/`: Express + TypeScript + Prisma (PostgreSQL / local Supabase). Business rules live here.
- `apps/web/`: Next.js 16 App Router, React 19, Tailwind 4. Vendor screens live under `apps/web/src/app/partner/*`.
- `packages/shared/`: Zod schemas, enums and state machines used by both.

Read these first: `README.md`, `plans/mehflix-customer-flow.md` (the customer-side blueprint, already being built),
`api/prisma/schema.prisma`, `api/src/modules/vendors/*`, `api/src/modules/plans/*`, `api/src/modules/team/*`,
`packages/shared/src/{enums,vendor-schemas,plan-schemas}.ts`, and `apps/web/src/app/partner/*`.

## 1. How Mehflix works (business rules — do not change them)

Mehflix is a **managed** event marketplace for every kind of event (weddings, birthdays, corporate, concerts…).

1. Vendors (venues/farmhouses, caterers, decorators, sound & lights, photographers, entertainers…) keep a
   **profile**: what they offer, photos, packages, a price shown by category, and an **availability calendar**.
2. Customers browse profiles, build a plan and **send it to the Mehflix team**. Customers **never contact vendors**
   and vendors **never contact customers**. Mehflix sits in the middle.
3. A Mehflix **coordinator** (role `coordinator`) checks each vendor's availability and agrees the vendor's price.
   That price is the **vendor cost** (`PlanItemCost.vendorCostMinor`). Mehflix then proposes its own price to the
   customer and keeps the difference (the margin).
4. When the customer pays the booking amount, the API creates a `Booking` per vendor (`status = paid`,
   `planItemId` set). A Mehflix **event manager** runs the event day.
5. After the event the team marks it completed. Mehflix pays the vendor (payouts are a later milestone; record what is owed).

**Hard privacy rules for the vendor side**
- A vendor must never see: the customer's phone, email or surname, the **customer price**
  (`Booking.agreedAmount` / proposal lines), or Mehflix's margin. Show the customer's **first name only**.
- A vendor sees: the event type, date/time, city/area, guest count, the customer's notes for that vendor, the
  vendor cost agreed with Mehflix, and the Mehflix event manager's name and phone.

## 2. Already done (do not redo)

- Pricing modes on `Package`: `fixed | starting_from | range | on_request`, plus `priceMaxAmount` and `priceUnit`
  (`per_event | per_head | per_dish | per_day`). Rules are in `packageCreateSchema` / `packagePriceError` (shared).
  Allowed modes per category are in `VendorCategory.metadata.pricingModes`
  (venues → starting_from; catering → range; stage_decor → on_request).
  The legacy `quote` mode was migrated to `on_request`.
- Public calendar: `GET /api/vendors/:slug/calendar?month=YYYY-MM` returns busy days.
  The owner manages availability with the existing `GET/POST/DELETE /api/vendors/:vendorId/availability`.
- Public vendor responses no longer expose phone, address or unknown `fields`.
- Plans / proposals / team API: `/api/plans/*` (customer) and `/api/team/*` (coordinator).
- The other engineer (Claude) is also changing **booking serialization**: a vendor viewing a plan booking will see
  the vendor cost, not `agreedAmount`. Check `api/src/modules/bookings/booking.service.ts` before you touch bookings.

## 3. What to build

### A. API: vendor requests from Mehflix (new module `api/src/modules/vendor-requests/`)
Mount at `/api/vendor/requests` (requires the `vendor` role; scope everything to vendors the user owns).
1. `GET /api/vendor/requests?status=pending|confirmed|declined|all` → plan items for my vendor(s), with event type,
   session name/start/end, city, guest count, customer **first name**, the item's notes, package name,
   `vendorStatus`, my quoted cost (if any), plan status. **Exclude** cancelled plans unless `status=all`.
2. `GET /api/vendor/requests/:itemId` → one item (same fields) plus the assigned coordinator's name.
3. `POST /api/vendor/requests/:itemId/respond` body `{ available: boolean, priceMinor?: number, note?: string }`:
   - available → `vendorStatus = confirmed`, and if `priceMinor` is given, upsert `PlanItemCost` with it
     (and the note). Unavailable → `vendorStatus = declined`.
   - Only allowed while the plan status is `submitted | in_review | proposal_sent | negotiating` and the item isn't `replaced`.
   - Notify the coordinator (use `notifyTeam` from `api/src/modules/plans/plan.common.ts`). Audit-log it.
   - A vendor may not change the price after the customer accepted a proposal containing the item.
4. `GET /api/vendor/bookings` → bookings for my vendor(s) where `planItemId` is set. Fields: date/time, event type,
   guests, customer first name, package, status, **vendor cost** (from `PlanItemCost`), event manager name and phone.
   Never `agreedAmount`.
5. Earnings: update `getMyEarnings` (`vendor.service.ts`) so plan bookings count the **vendor cost** of
   completed bookings as "owed by Mehflix". Keep the legacy booking-payment totals separate.
6. Zod schemas go in a new `packages/shared/src/vendor-request-schemas.ts`. Export it from `index.ts`.
7. Tests in `api/tests/integration/` (see `exit-gates.db.test.ts` for DB patterns; sign HS256 tokens with
   `SUPABASE_JWT_SECRET` for HTTP tests):
   - vendor A can't read or respond to vendor B's items;
   - **no response leaks** customer phone/email/surname, `agreedAmount`, proposal prices or margin;
   - respond rules (plan status, replaced items, after acceptance);
   - earnings math.
   If you need schema changes, add a **new** Prisma migration after the latest one (never edit existing
   migrations), plus RLS policies for any new table (see the security migrations).

### B. Web: vendor section (`apps/web/src/app/partner/*`)
Use the existing workspace shell and UI components (`components/ui`, `components/partner`), server components,
server actions in `app/actions/partner.ts`, and `lib/api/partner.ts` for API adapters. Never show invented data:
use `loadOrError` + `<LoadError>` + `EmptyState` (another agent is removing all mock data from the web app; if
`lib/mock*` still exists, do not import it).

1. **Dashboard** `/partner`: counts of new Mehflix requests, upcoming bookings, the next event, a profile-completeness
   checklist (photos, packages with prices, calendar updated in the last 30 days, verification status).
2. **Listing editor** `/partner/listing`: description, what we offer, gallery, packages. The package form adapts to
   the category's allowed pricing modes:
   - venue: "Starting from" + unit, with the hint "place only — food and decor are not included";
   - catering: min–max per head/per dish, and optional menu/dish lines in the description;
   - decor: "Priced by Mehflix team" (no price fields).
   Show a live preview of how the price will appear to customers. Phone and address are private; say so on the form.
3. **Calendar** `/partner/calendar`: month view; mark/unmark blackout days; show Mehflix bookings on their days.
4. **Requests from Mehflix** `/partner/requests` (replaces the old customer quote requests): a list with filters,
   and a detail page with event info, customer notes for this vendor, and an **Available / Not available** answer with an
   optional price for Mehflix and a note. After the customer accepts, it becomes read-only.
   **Delete** the old customer-quote screens: `/partner/requests/[id]/quote`, `/partner/requests/[id]/revisions`,
   the quote builder component, and any customer↔vendor chat entry points in the partner area.
5. **Bookings** `/partner/bookings` + detail: Mehflix bookings with date, guests, package, vendor cost, status,
   event manager contact, and a link to the call sheet (`/partner/call-sheets`).
6. **Earnings** `/partner/earnings`: owed by Mehflix (completed), upcoming (paid, not yet completed), and the
   note "Payouts are handled by Mehflix after the event."
7. **Onboarding / verification / subscription**: keep them working. Copy must say vendors get bookings
   **through the Mehflix team**, not from customers directly.
8. Mobile-friendly. Every action shows success or error. Use `describeApiError` for API errors.

## 4. Boundaries (another engineer is working in parallel)

- **Do not edit**: `apps/web/src/app/(landing)`, `(public)`, `/host/*`, `/team/*`, `/admin/*`,
  `apps/web/src/lib/api/{client,load,session,host,marketplace,search}.ts`, `proxy.ts`,
  `api/src/modules/{plans,team,bookings}/*` (read-only for you except as stated in 3.A.4/5),
  or existing migrations.
- You may edit: `apps/web/src/app/partner/**`, `apps/web/src/components/partner/**`, `apps/web/src/app/actions/partner.ts`,
  `apps/web/src/lib/api/partner.ts`, `api/src/modules/vendor-requests/**` (new), `api/src/modules/vendors/vendor.service.ts`
  (earnings only), `api/src/app.ts` (one line to mount your router), `packages/shared/src/vendor-request-schemas.ts` (new)
  and `index.ts` (one export line), and `api/tests/**` (new test files).
- Work on a branch `feat/vendor-section`. Commit in small steps; end each commit message with
  `Co-Authored-By: <your model attribution>`.

## 5. Done when
- `pnpm typecheck`, `pnpm --filter @mehflix/api test` (with `RUN_DB_TESTS=1` and local Supabase running), and
  `pnpm --filter @mehflix/web build` all pass.
- Signed in as `owner.venue@mehflix.pk`, a vendor can edit packages with category pricing, block a day, see a
  Mehflix request, answer it with a price, and see the resulting booking and earnings. Nowhere does the vendor see
  customer contact details or the customer price.
- Report: what you built, the endpoints you added, files deleted, test results, and anything left undone.
