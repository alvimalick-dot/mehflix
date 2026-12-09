# Mehflix

Event marketplace for concerts and corporate/brand events. Customers plan an
event, break it into sessions, request quotes from verified vendors, compare,
book, pay a protected advance, and review. Launch market: **Islamabad /
Rawalpindi**, PKR, English (`Asia/Karachi`), with Urdu/RTL planned for
Milestone 3.

## Monorepo layout

```
.
├─ api/                 Express + Prisma REST API (business logic, source of truth)
├─ packages/
│  └─ shared/           Zod schemas, types, enums, money/state-machine helpers
├─ supabase/            Local Supabase config (Auth, Postgres, Storage, Mailpit)
├─ pnpm-workspace.yaml
└─ docker-compose.yml   (legacy) standalone Postgres — superseded by Supabase
```

Web (`apps/web`) and mobile (`apps/mobile`) apps are planned for later
milestones; none exist yet.

## Stack

- **API:** Node.js + Express + TypeScript, Zod validation, modular monolith
- **Data:** PostgreSQL (Supabase), Prisma migrations (+ hand-written SQL for RLS,
  exclusion constraints, triggers, extensions)
- **Auth:** Supabase Auth (email/password + phone OTP). API verifies ES256 access
  tokens via JWKS (HS256 fallback) and resolves database-backed roles
- **Storage:** Supabase Storage private bucket for vendor verification documents
- **Money:** integer minor units (paisa); PKR default; UTC instants + IANA timezone
- **Messaging:** in-app chat is the primary channel; email + WhatsApp deep links
  accompany status changes

## Prerequisites

- Node.js >= 20 (developed on 24.x)
- pnpm 11.x
- Docker (for local Supabase)
- Supabase CLI (`supabase`)

## Quick start

```powershell
# 1. Start the local Supabase stack (Postgres 54322, API 54321, Studio 54323, Mailpit 54324)
supabase start

# 2. Install workspace dependencies
pnpm install

# 3. Configure the API
copy api\.env.example api\.env      # already pointed at local Supabase

# 4. Apply migrations (init + security/RLS) and seed reference + demo data
pnpm db:migrate
pnpm db:seed

# 5. Build shared package and run the API
pnpm --filter @mehflix/shared build
pnpm --filter @mehflix/api dev      # http://localhost:4000
```

Health check: `GET http://localhost:4000/health`

Migrations use `prisma migrate deploy` (never `db push`) so the hand-written
security migration applies the exclusion constraint, RLS policies, and triggers.

## Seeded accounts

Seeding creates application `users` rows (no passwords — auth lives in Supabase
Auth). The first sign-up/login through the API with a seeded email links the
Supabase auth identity to the existing row via `provisionUser`.

| Role        | Email                      | Notes                         |
|-------------|----------------------------|-------------------------------|
| super_admin | admin@mehflix.pk           | platform settings / admin     |
| reviewer    | reviewer@mehflix.pk        | verification review queue     |
| customer    | customer@mehflix.pk        | owns “Demo Events Co” company |
| customer    | member@mehflix.pk          | company team member (admin)   |
| vendor      | owner.venue@mehflix.pk     | Skyline Grand Hall (trusted)  |
| vendor      | owner.sound@mehflix.pk     | Pulse Sound & Lights          |
| vendor      | owner.decor@mehflix.pk     | Royal Stage & Decor           |
| vendor      | owner.catering@mehflix.pk  | Spice Route Catering          |

Seed also includes: Islamabad/Rawalpindi (launch cities), four enabled launch
categories (Venues, Sound & Lights, Stage & Decor, Catering), disabled
categories, event types (corporate event + concert enabled) with category
suggestions and checklists (e.g. concert NOC, security, sound-limit), canned
rejection reasons, platform settings (advance %, quote validity, expiry),
refund rules, and subscription plans.

## Security model

- Auth: Supabase access tokens verified by the API (ES256/JWKS, HS256 fallback).
- Authorization: database-backed roles (`customer`, `vendor`, `reviewer`,
  `super_admin`); clients never set privileged fields.
- RLS: enabled on every table; 89 policies across identity, companies/teams,
  marketplace config, vendors, events/sessions, quote requests, transactions,
  reviews, messaging, and operations.
- Double-booking: GiST exclusion constraint over `vendorId` + time range for
  accepted/paid/completed bookings.
- State machines: booking and vendor-verification transitions enforced by
  triggers in addition to server logic.
- Verification/trust: LISTED (phone verified, cannot transact) → VERIFIED
  (documents approved) → TRUSTED (completed events + good reviews).

## Scripts (root)

| Command | Action |
|---|---|
| `pnpm db:migrate` | `prisma migrate dev` (creates/applies migrations) |
| `pnpm db:seed` | seed reference + demo data |
| `pnpm db:generate` | regenerate Prisma Client |
| `pnpm typecheck` | typecheck all workspaces |
| `pnpm build` | build all workspaces |

## Current status

Milestone 1 (Trusted Core) foundation: monorepo, shared package, Supabase auth
slice, reconciled schema (46 models) with squashed init + security migrations,
launch seed data, and verified security invariants (overlap exclusion, RLS
isolation, role-escalation block, privileged-field guard). Domain modules
(vendors, events/sessions, quote requests, admin) are next.
