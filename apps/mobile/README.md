# Mehflix mobile

Expo Router app for Mehflix customers and vendors.

## Configure and run

Install dependencies from the repository root, then set the API and Supabase
public client configuration in the environment used to launch Expo:

```powershell
$env:EXPO_PUBLIC_API_URL = "http://<PC LAN IP>:4200"
$env:EXPO_PUBLIC_SUPABASE_URL = "http://<PC LAN IP>:54321"
$env:EXPO_PUBLIC_SUPABASE_ANON_KEY = "<Supabase anon key>"
$env:EXPO_PUBLIC_WEB_URL = "https://mehflix.pk"
$env:EXPO_PUBLIC_EAS_PROJECT_ID = "<EAS project UUID>"
pnpm --filter @mehflix/mobile start
```

Use the PC's LAN IP when testing on a phone; `localhost` refers to the phone.
Only the Supabase anon key belongs in the app. Never add a service-role key or
other server secret.

Link the app to an EAS project before enabling push notifications. The project
ID can be read from `Constants.easConfig` after EAS setup or provided through
`EXPO_PUBLIC_EAS_PROJECT_ID`.

## Test on a phone with Expo Go

1. On the PC, start the local Supabase stack and apply the Prisma migrations:

   ```powershell
   supabase start
   supabase status
   pnpm --filter @mehflix/shared build
   pnpm --filter @mehflix/api exec prisma migrate deploy
   pnpm --filter @mehflix/api build
   $env:PORT = "4200"
   pnpm --filter @mehflix/api start
   ```

   From `supabase status`, use the API URL and copy only the public `anon` key
   (never the `service_role` key).

2. In a second PowerShell window, set the PC's LAN IP and public Supabase anon
   key, then start Expo:

   ```powershell
   $env:EXPO_PUBLIC_API_URL = "http://<PC LAN IP>:4200"
   $env:EXPO_PUBLIC_SUPABASE_URL = "http://<PC LAN IP>:54321"
   $env:EXPO_PUBLIC_SUPABASE_ANON_KEY = "<Supabase anon key>"
   $env:EXPO_PUBLIC_WEB_URL = "https://mehflix.pk"
   pnpm --filter @mehflix/mobile start
   ```

   Connect the phone and PC to the same Wi-Fi, allow the API port through
   Windows Firewall, open Expo Go, and scan the QR code. Do not use `localhost`
   for either API URL.

3. In the app, browse as a guest, add a vendor to **My plan**, choose an event
   type, city, guest count and session date, then tap **Send to Mehflix**. Sign
   in with `customer@mehflix.pk` / `Mehflix123!`, confirm sending, and open the
   new plan.
4. If the plan includes Skyline Grand Hall, sign in to the app as
   `owner.venue@mehflix.pk` / `Mehflix123!` (sign out of the customer account
   first), open **Requests**, and answer the request with availability and a
   cost. Sign out and return to the customer account. After the coordinator
   books the plan in step 6, sign in as the vendor again and verify **Bookings**
   and **Calendar**.
5. On the website, sign in as `coordinator@mehflix.pk` / `Mehflix123!`, review
   the plan and send a proposal. Back in the app, refresh the plan and submit a
   counter below the total. The coordinator sends a revised proposal from the
   website; in the app, accept it, acknowledge the cancellation rules and pay
   the test booking amount.
6. After payment, the coordinator books the vendors and assigns an event
   manager on the website. Refresh the app and confirm the payment totals and
   event manager appear. On the website, mark the event complete; in the app,
   submit the platform review and vendor reviews.

Remote push delivery cannot be tested with Expo Go on Android. For push tests,
link an EAS project, provide its project ID at build time, then install a
development build (`eas build --profile development --platform android` or
`--platform ios`). In the app, open **Notifications** (customer) or
**Account → Notifications and push settings** (vendor), enable push, and trigger
one of the listed plan updates from the website.

## Available mobile flows

Customers can browse vendors, keep a guest plan, send it after signing in, view
plans and proposals, message the Mehflix team, manage cancellation and reviews,
and read plan notifications. Vendors can view requests from the Mehflix team,
respond with availability and their cost, view bookings and earnings, and block
or unblock dates. Coordinator and admin accounts are directed to the website.

Push notifications cover proposal readiness, Mehflix messages, booking amount
receipt, event-manager assignment and completion. Remote push testing requires an
EAS project ID and a development build; Expo Go does not support remote push on
Android. Real-device end-to-end verification is still outstanding. Vendor
listing, package, subscription, verification and media tools remain
website-only.

## Checks

```powershell
pnpm --filter @mehflix/shared build
pnpm --filter @mehflix/mobile typecheck
pnpm --filter @mehflix/mobile test
```

## EAS builds

Install and authenticate the EAS CLI, then configure the project with
`eas build:configure`. Build a development, preview, or production profile with
`eas build --profile <profile> --platform android` or `--platform ios`. iOS builds
run on EAS's macOS builders.

## Website-only tasks

Team coordination, administration, vendor verification documents, subscriptions,
and advanced listing/media management remain on the Mehflix website.

TODO: Replace Expo's icon and splash artwork after the owner selects the Mehflix logo.
