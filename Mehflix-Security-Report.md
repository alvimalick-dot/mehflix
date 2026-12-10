# Mehflix Security Report

**Date:** 2026-12-11
**Branch:** `fix/security` (worktree `Desktop\MehflixApp-security`), 12 commits on top of `main`. Not pushed or merged.
**Scope:** website (`apps/web`), API (`api`), database and Supabase row-level security, payments and plan workflow, dependencies. Mobile app code was not audited.

## Summary

Before this work, the risk was **high**. Four problems mattered most:

- The website trusted an editable cookie for roles.
- Test payments would have "succeeded" in production.
- The public Supabase key could read every vendor's phone, address and CNIC hash.
- Concurrent payments could deadlock the database.

All the findings below are fixed on the branch and covered by tests. Two things remain for the owner: the dependency upgrades, and the deployment settings listed under "Before you deploy". If any of those settings is missing, the API refuses to start or payments stay off. Nothing fails open.

**Test results (local, 2026-12-11):**

| Check | Result |
|---|---|
| API tests (`RUN_DB_TESTS=1 pnpm --filter @mehflix/api test`) | 119 pass, 1 fail* |
| Website end-to-end tests (Playwright: route guard, security headers, full customer flow) | 10 / 10 pass |
| Website typecheck and production build | pass |
| API typecheck and build | pass |

\* The failing test is "migrations are applied". The shared local database also holds the mobile branch's `notification_devices` migration, which this branch doesn't have. It passes once the two branches are merged.

## Findings and fixes

| # | Severity | What was wrong | Fix | Commit |
|---|---|---|---|---|
| 1 | High | **Route guard:** the website decided roles from the unsigned `mf_user` cookie. Editing it opened other roles' workspaces. | Every workspace request is checked against `/api/auth/me`, and pages load the user from the API. Bad tokens, API errors and odd responses all fail closed. | ec36c68, 0d57a90 |
| 2 | High | **Test payments in production:** with the stub provider, "payments" would succeed in production. | In production the stub refuses with "Online payment is coming soon" (422), unless `ALLOW_TEST_PAYMENTS=true`. The pay page shows the same message. | 3ddb8f6 |
| 3 | High | **Public key reads vendor contact details:** the Supabase anon key, which is public, and any signed-up user could read whole vendor rows (phone, address, GPS, CNIC hash, owner id, private fields, suspension reason). That breaks the no-direct-contact model. Review authors and the migration history were readable too. | Column grants: anon and signed-in users see only public vendor columns. New columns are private by default. | f33c119 |
| 4 | High | **Payment deadlock:** ten simultaneous payments on one plan deadlocked the database (500). A payment racing a cancel could overwrite the plan's status. | Plan status changes are compare-and-set. Payment claims the plan first, and losers get a clean 409. | 45882e1 |
| 5 | High | **Account takeover by email relink:** sign-up and sync could attach an existing account, including staff accounts, to a new login with the same email. | An account linked to another login gives 409. An unclaimed account with staff roles gives 403 in production. A failed sign-up removes the half-made login. | 881a2be |
| 6 | Medium | **Passwordless demo accounts in production:** the seed created demo accounts, including admins, in production. | The seed is split: reference data always, demo data only with `SEED_DEMO=true` outside production. `demo:remove` and `make-admin` scripts added. | b52d1b8 |
| 7 | Medium | **CORS and headers:** CORS could fall back to allow-all. The website had no CSP or other security headers. | The API won't start in production without an exact https `CORS_ORIGIN`. The website sends a nonce CSP, HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy and Permissions-Policy. | b538907 |
| 8 | Medium | **Rate-limit lockout:** all website traffic comes from one server IP. The auth limiter, and then the general limiter, returned 429 on `/auth/me`, locking signed-in users out ("Unable to verify your session"). | Per-visitor limits use the forwarded IP, proven with a shared website key. Website calls get 600/min per user, direct callers 120/min. Session checks are no longer limited as logins. | b538907, 237fb54 |
| 9 | Medium | **No limits on costly actions:** plan sends, plan chat and search were unlimited. | Plan sends 10/hour per account, chat and counter-offers 30 per 10 min, search 60/min. | 82e384f |
| 10 | Medium | **Old deposit route still open:** the pre-managed deposit route could pay a Mehflix-managed booking directly. | Refused for managed bookings. | 82e384f |
| 11 | Medium | **Below-cost proposals:** a coordinator could propose a price below the vendor's cost. | Refused with a clear message. | 45882e1 |
| 12 | Low | **JWKS refetch on every unknown key id:** junk tokens with random key ids made the API refetch Supabase's keys each time. | Refetch at most every 30 s. | 677ac7c |
| 13 | Low | **Case-sensitive team lookup:** adding a team member by email was case-sensitive, so duplicates were possible. | Case-insensitive lookup. | a7174ce |
| 14 | Low | **Logs:** cookies and the website key could appear in request logs. | Redacted. | b538907 |

## Checked and fine

- **Login and roles:** missing, forged, expired and wrong-key tokens get 401. Every role gets 403 outside its own area (`api-auth.db.test.ts`).
- **Privacy:** customer plan JSON never contains vendor contact, cost or margin. Vendors never see the customer price. Both are checked on the raw HTTP responses.
- **Money and workflow:**
  - Paying before accepting is refused.
  - Counter-offers of 0, negative, fractional or text amounts get 400.
  - A counter-offer above the proposal is refused.
  - Stale and superseded proposals can't be accepted.
  - 20 concurrent accepts give exactly one winner.
  - Payments are idempotent per key.
- **Old quote-model routes:** booking and quote creation is staff-only, direct vendor chat is closed, and managed bookings can't be moved by hand.
- **Secrets:** no `.env` files are tracked in git. History contains only local development defaults, and logs don't print tokens.
- **Row-level security:**
  - RLS is on for every table.
  - Anon policies cover only public catalogue data.
  - Plan cost rows are team-only.
- **Website:**
  - No `dangerouslySetInnerHTML`.
  - Sign-in redirects only go to allowed same-site paths.
  - Session cookies are `HttpOnly`, `SameSite=Lax`, and `Secure` in production.
  - Sign-out followed by Back shows no workspace content.

## Still open (not blockers, separate tasks)

- **zod below 4.6.6 (audit: high):** the API uses zod v3, and the fix needs the v4 major upgrade. The 1 MB body limit reduces the risk. Plan a zod v4 upgrade.
- **OpenTelemetry through `@sentry/node` v8 (audit: 7 moderate):** upgrade Sentry to the current major.
- **Legacy `quote_requests` RLS policy:** it compares a column to itself, so vendors can never read rows through it. It only blocks too much and leaks nothing, and the API doesn't use it. Fix or drop it when the old quote model is removed.
- **Real payment gateway:** when one replaces the stub, a failed booking after a successful charge must void or refund the charge. The code comment in `payBookingAmount` marks the spot.

## Before you deploy (owner steps)

Do these in order. Steps 1 to 3 must be done **before** the new API goes live, or it won't start or users get throttled.

1. **Railway (API):** set `CORS_ORIGIN` to the exact website origin, for example `https://mehflix.pk`. It must be https, with no trailing path and no `*`.
2. **Shared website key:** generate one random value of 32+ characters. Set it as `WEB_PROXY_KEY` on Railway and as `MEHFLIX_PROXY_KEY` on Vercel. Both must be identical.
3. **Check that these are set on Vercel:** `MEHFLIX_DRAFT_SECRET` (the website refuses to start plans without it) and `MEHFLIX_API_URL`.
4. **Make sure `ALLOW_TEST_PAYMENTS` is not set** in production. Leave `PAYMENT_PROVIDER=stub` until a real gateway is connected. Customers then see "Online payment is coming soon" and the team arranges payment.
5. **Apply database migrations**, including `20261211120000_lock_public_columns`, with the normal deploy (`prisma migrate deploy`).
6. **Rotate secrets:** change the Supabase database password and the service-role key, and update Railway.
7. **Remove demo data from production** from `api/` against production:
   - Run `pnpm demo:remove` first. It's a dry run that lists what it would remove.
   - Then run `pnpm demo:remove --confirm`. Anything linked to real bookings, plans or payments is kept.
8. **Create the first admin:** sign up normally, confirm the email, then run `pnpm make-admin <your-email>`.
9. **Supabase Auth settings:**
   - Email confirmation on.
   - Site URL set to the live website.
   - Redirect URLs limited to the live website.
   - Leaked-password protection on.
10. **After deploy, smoke test:**
    - Open `/host` signed out: you should be sent to sign-in.
    - Sign in as a customer and open `/admin`: you should be refused.
    - Check that the response headers include `Content-Security-Policy`.
