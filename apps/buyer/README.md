# KisanBol buyer

M0 Expo app for Android, iOS and web. English/Urdu, explicit RTL text and layout, Personal/Business preview, browse/search/category filters, farmer pages, a local demo basket, order empty state and account placeholder. Android hardware Back closes the farmer page or returns to browse.

From the repository root:

```sh
pnpm install --lockfile=false
pnpm --filter @kisanbol/buyer start
pnpm --filter @kisanbol/buyer android
pnpm --filter @kisanbol/buyer web
pnpm --filter @kisanbol/buyer typecheck
pnpm --filter @kisanbol/buyer build:web
```

Use Expo Go matching this SDK, or an Android emulator. All data is synthetic and labelled. Basket quantities are integer grams, prices integer paisa. No fee, total, availability or order status is computed by the client. Basket and language are in memory; a reload clears them. Business mode is a preview, with bulk ordering scheduled for M3. Navigation is currently local state with Android Back support; deep links and authentication are future work.

Integration dependencies: Hassan's `packages/shared` schemas and unit helpers, OTP/JWT and checkout; Anjum's catalogue/farmer routes. `src/demo.ts` and its display adapters are temporary UI fixtures, not a proposed API contract. Replace them with schema-validated HTTP responses once contracts land. No API calls, credentials, phone numbers, CNICs or wallet details are stored. Checkout is disabled pending integration.

Smoke check: switch English/Urdu on every tab; search with English and Urdu names; open a grower; add/remove produce and change kg quantities; check empty basket and orders; use Android Back. RTL needs physical Android verification before the pilot.

## Verification

TypeScript, Expo dependency compatibility, web export and Android JavaScript/Hermes export pass. Android export verifies bundling; it is not an APK or device test. Browser interaction and physical device checks remain outstanding because the browser automation host was unavailable in this session.
