This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

This app lives in the `seene` pnpm monorepo (`apps/mobile`). Run commands from `apps/mobile` with `npx`, or from the repo root as `pnpm mobile <script>`. Never commit a `bun.lock` or `package-lock.json`.

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Running on a device: how the JS bundle is found

- **Release** (fastlane store builds, Xcode Release) embeds `main.jsbundle`
  (`AppDelegate.bundleURL`, `#else` branch) and never needs Metro.
- **Debug** loads JS from Metro. The app is a dev client (`expo-dev-client`): at launch
  it opens the last server it used or
  shows the launcher with the servers on the network and "Enter URL manually".
- `expo run:ios --device` also writes the Mac's current LAN IP into the app (`ip.txt`).
  Without the dev client, a Debug build installed on one network (e.g. a phone hotspot,
  `172.20.10.x`) failed with "No script URL provided" once the Mac moved to another Wi-Fi:
  the baked IP no longer reached Metro (issue #117). With the dev client, pick the server
  in the launcher instead of rebuilding.
- Phone and Mac must be on the same network, and Metro's port must match the one the app
  was built with (`--port`). A Metro of another project on 8081 is not ours: check
  `lsof -iTCP:8081 -sTCP:LISTEN` before blaming the bundle.

## Releasing (fastlane, no EAS)

Store builds are made with fastlane from `apps/mobile/fastlane/Fastfile`. Each lane runs
`npx expo prebuild --clean` (ios/ and android/ stay generated, never committed), sets the next
build number from the store, builds, signs and uploads.

```bash
cd apps/mobile
bundle install                 # once; Ruby from .ruby-version, gems in vendor/bundle
pnpm release:ios               # bundle exec fastlane ios beta     → TestFlight
pnpm release:android           # bundle exec fastlane android beta → Play, internal track, draft
```

Or GitHub → Actions → **mobile-release** → Run workflow (ios / android / both).

- **iOS signing:** automatic (Xcode cloud signing) through an App Store Connect API key, team
  `W942666J8B`. No certificates or profiles to keep by hand.
- **Build numbers:** iOS = latest TestFlight build of this version + 1; Android = highest
  versionCode on any Play track + 1. The version itself is `expo.version` in `app.json`.
- **Local secrets:** the Fastfile reads `apps/mobile/.env.local` (gitignored), so `SENTRY_AUTH_TOKEN`
  and the `ASC_*` / Android values can live there; variables already set in the environment win.
- **JS environment:** `EXPO_PUBLIC_*` come from the environment (CI variables) or `.env.local`.
  The Sentry DSN is set by the Fastfile. Without `SENTRY_AUTH_TOKEN` the build skips the
  source map / dSYM upload instead of failing.

| Name | Where | What |
| --- | --- | --- |
| `ASC_KEY_ID`, `ASC_ISSUER_ID` | env / GitHub secret | App Store Connect → Users and Access → Integrations → Team keys (role Admin, needed for cloud signing) |
| `ASC_KEY_P8` | env / GitHub secret | contents of the `.p8` file (plain or base64) |
| `ANDROID_KEYSTORE_BASE64` | env / GitHub secret | upload keystore, `base64 -i upload.keystore` |
| `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` | env / GitHub secret | for that keystore |
| `PLAY_JSON_KEY` | env / GitHub secret | Google Play service account JSON (Play Console → API access) |
| `SENTRY_AUTH_TOKEN` | env / GitHub secret | optional: Sentry organization token for uploads |
| `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_SITE_URL` | GitHub variables (locally `.env.local`) | public values baked into the bundle |

Google Play only accepts API uploads once the app exists in Play Console and its first
build was uploaded by hand.

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
