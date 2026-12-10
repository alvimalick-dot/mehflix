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
pnpm --filter @mehflix/mobile start
```

Use the PC's LAN IP when testing on a phone; `localhost` refers to the phone.
Only the Supabase anon key belongs in the app. Never add a service-role key or
other server secret.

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
