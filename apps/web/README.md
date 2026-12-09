# @mehflix/web

Next.js (App Router) + Tailwind v4 frontend for Mehflix, built from the
"Run of Show" Figma design system (exports in `/design`).

```powershell
pnpm install
pnpm --filter @mehflix/web dev    # http://localhost:3000
```

## Structure

```
src/
  app/
    globals.css        Design tokens (colours, type, 1.5 px rules, focus ring, motion)
    layout.tsx         Fonts: Bricolage Grotesque, Atkinson Hyperlegible Next, Noto Nastaliq Urdu
    (public)/          Marketing + marketplace (landing, sign-in, search, categories, vendor detail)
    host/              Host workspace (events, run sheets, quotes, checkout, bookings, show-day)
    partner/           Vendor workspace (onboarding, verification, requests, calendar, earnings)
    admin/             Marketplace admin (verification queue, disputes, catalog, audit, roles)
    print/             Printable call sheets (no shell)
    ur/                Urdu / RTL screens
  components/
    ui/                Design-system primitives (Button, TrustBand, StatusPill, RunSheet, QuotePaper, BookingTicket…)
    shell/             PublicShell and WorkspaceShell (host / partner / admin sidebars)
  lib/
    mock*.ts           Demo data matching the designs — swap for API calls to the Express API (:4000)
```

## Design rules carried into code

- Status always has a text label; trust tiers read stripe + symbol + label together.
- Tabular numerals (`tnum`) for call times and PKR amounts.
- 44 px minimum targets, visible 2 px gel-blue focus ring.
- Only a confirmed booking gets the notched ticket and the ~400 ms "BOOKED" stamp
  (transform/opacity only; static under `prefers-reduced-motion`).
- Every data view has loading / empty / error states.
- Logical CSS properties throughout so `/ur` mirrors correctly.

All data is currently mocked; pages are wired for real API integration later.
