# Handoff to Hassan (core)

Everything below is outside my ownership (`apps/api/src/modules`). Nothing here
has been edited on `anjum/backend`; this is the list of wiring and schema work
needed to make the modules live, written against the M0 schema that is now on
`main`.

## 1. `packages/shared` — contracts to move

The draft schemas are in each module's `schema.ts`. They are additive; nothing
renames an existing field.

| Draft file | Exports | Consumer |
| --- | --- | --- |
| `crops/schema.ts` | `Crop`, `CropGrade`, `CropListResponse` | buyer app, ops, voice agent |
| `mandi/schema.ts` | `MandiPriceQuery`, `MandiPriceResponse` | voice agent |
| `catalogue/schema.ts` | `ListingQuery`, `ListingCard`, `ListingPage`, `FarmerShop` | buyer app |
| `delivery/schema.ts` | `DeliveryQuote`, `Delivery`, `DeliveryScheduleRequest` | buyer app, ops |
| `field/schema.ts` | `FieldAssignment`, `FieldCheck`, `PhotoUpload` | ops/field app |
| `collection-points/schema.ts` | `CollectionPoint`, `CollectionPointList` | buyer app, ops |

`lib/units.ts` imports the base conversions (`rupeesToPaisa`, `maundsToGrams`,
the constants) from `@kisanbol/shared` and only keeps the AMIS-specific
conversions and `roundToStep` locally.

`lib/crop-seed.ts` is the pilot crop list. It is shaped exactly like the core
`Crop` model (`id` = slug, `grades` JSON), so `seedCrops()` writes it directly.

## 2. Prisma — what exists and what is missing

The M0 schema already has `Farmer`, `Crop` (`grades` JSON), `FarmerCrop`,
`Listing`, `Buyer`, `Call`. The modules match those models:

- `catalogue/query.ts` filters on `listings.cropId`, `status = 'live'`,
  `qtyAvailableG`, `pricePerKgPaisa`, `readyFrom` / `availableUntil` (as
  `Date`s at UTC midnight) and `farmer.district` / `farmer.tehsil`.
- `crops/seed.ts` upserts `crop` by `id` with `grades` JSON.
- `field` and `delivery` never join core tables except through the injected
  actions.

### Still needed (M2 tables)

```prisma
model MandiPrice {
  id              String   @id @default(uuid())
  cropId          String   @map("crop_id")
  crop            Crop     @relation(fields: [cropId], references: [id])
  mandi           String
  district        String
  date            DateTime @db.Date
  minPaisaPerKg   Int      @map("min_paisa_per_kg")
  maxPaisaPerKg   Int      @map("max_paisa_per_kg")
  modalPaisaPerKg Int      @map("modal_paisa_per_kg")
  source          String   @default("amis_punjab")

  @@unique([cropId, mandi, date]) // adapter expects cropId_mandi_date
  @@index([district, date])
  @@map("mandi_prices")
}

model CollectionPoint {
  id           String   @id @default(uuid())
  slug         String   @unique
  name         String
  district     String
  tehsil       String
  address      String
  locationHint String   @map("location_hint")
  openingHours String   @map("opening_hours")
  createdAt    DateTime @default(now()) @map("created_at")

  @@index([district, tehsil])
  @@map("collection_points")
}

enum DeliveryStatus {
  scheduled
  picked_up
  delivered
  cancelled
  failed
}

model Delivery {
  id               String         @id @default(uuid())
  orderId          String         @unique @map("order_id")
  order            Order          @relation(fields: [orderId], references: [id])
  route            String         // 'A' | 'B' | 'C'
  provider         String         // 'manual' | 'bykea'
  feePaisa         Int            @map("fee_paisa")
  qtyG             Int            @map("qty_g")
  pickupAt         DateTime       @map("pickup_at")
  externalRef      String         @map("external_ref")
  trackingUrl      String?        @map("tracking_url")
  status           DeliveryStatus @default(scheduled)
  providerFallback Boolean        @default(false) @map("provider_fallback")
  // Courier contacts: needed to hand the parcel over; never returned in lists.
  pickupName       String         @map("pickup_name")
  pickupPhone      String         @map("pickup_phone")
  pickupAddress    String         @map("pickup_address")
  dropoffName      String         @map("dropoff_name")
  dropoffPhone     String         @map("dropoff_phone")
  dropoffAddress   String         @map("dropoff_address")
  createdAt        DateTime       @default(now()) @map("created_at")
  updatedAt        DateTime       @updatedAt @map("updated_at")

  @@index([status, pickupAt])
  @@map("deliveries")
}

model FieldCheck {
  id             String   @id @default(uuid())
  orderId        String   @map("order_id")
  order          Order    @relation(fields: [orderId], references: [id])
  pointId        String   @map("point_id")
  agentId        String   @map("agent_id")
  expectedQtyG   Int      @map("expected_qty_g")
  confirmedQtyG  Int      @map("confirmed_qty_g")
  variancePct    Float    @map("variance_pct")
  varianceReason String?  @map("variance_reason")
  photoKeys      String[] @map("photo_keys")
  notes          String?
  status         String   @default("confirmed")
  checkedInAt    DateTime @map("checked_in_at")

  @@index([pointId, checkedInAt])
  @@map("field_checks")
}
```

`Delivery` and `FieldCheck` reference `Order`, which core still has to add
(M1). Until then the services are testable with in-memory repositories.

### Gaps the modules hit

1. **`listings` photo.** Cards no longer return a photo (there is no column).
   Decide `listings.photo_url` or a `listing_photos` table and the card gains
   `photoUrl`.
2. **Distance.** `farmers` has village/tehsil/district but no coordinates, so
   "browse near me" is district/tehsil matching today, and delivery quotes need
   the caller to supply `distanceKm` or accept a route average. See issue #6.
3. **Ratings and completed orders.** The farmer page exposes `rating` and
   `ordersCompleted`; pass them as aggregates from `ratings`/`orders` when those
   tables land, otherwise `null` / `0`.

## 3. `apps/api/src/server.ts` and `modules/index.ts`

`buildServer` registers whatever is in `modules/index.ts` and skips a module
that throws. The module list only contains plugins that work without DB access
(`crops`, `collection-points`). To enable the rest, build the services in core
and add them to the list (the `Module` type takes one argument, so wrap):

```ts
import { cataloguePlugin } from './catalogue/index';
import { createCatalogueService } from './catalogue/service';
import { mandiPlugin } from './mandi/index';
import { MandiService, createPrismaMandiRepository } from './mandi/service';
import { deliveryPlugin } from './delivery/index';
import { createDeliveryService } from './delivery/service';
import { createProviderRegistry } from './delivery/provider';
import { fieldPlugin } from './field/index';
import { createFieldService } from './field/service';

const mandi = new MandiService(createPrismaMandiRepository(prisma));

export const modules: Module[] = [
  { name: 'crops', plugin: (app) => cropsPlugin(app, {}) },
  { name: 'collection-points', plugin: (app) => collectionPointsPlugin(app, {}) },
  { name: 'catalogue', plugin: (app) => cataloguePlugin(app, { service: createCatalogueService(catalogueRepository(prisma)) }) },
  { name: 'mandi', plugin: (app) => mandiPlugin(app, { service: mandi }) },
  { name: 'delivery', plugin: (app) => deliveryPlugin(app, { service: createDeliveryService({ repo: deliveryRepository(prisma), providers, orders: coreOrderActions }) }) },
  { name: 'field', plugin: (app) => fieldPlugin(app, { service: createFieldService({ repo: fieldRepository(prisma), orders: coreOrderActions, farmers: coreFarmerActions, photos: r2Signer }) }) },
];
```

Adapters to write in core (each is a small Prisma mapping):

- `catalogueRepository(prisma)`: `findListings`, `countListings`,
  `findFarmerShop`, selecting exactly the fields in `ListingRow` /
  `FarmerShopRow` (`catalogue/query.ts`). No CNIC, wallet or transcript fields.
- `deliveryRepository(prisma)`: `save`, `findByOrderId`, `updateStatus`.
- `fieldRepository(prisma)`: `findAssignment`, `listAssignments`, `saveCheck`,
  `findCheck`.
- `getPoints` for collection points once the table exists; the seed is used
  until then.

## 4. Core actions the modules call

Passed as plain objects (`lib/core-services.ts`), so core keeps every
transition:

```ts
type CoreOrderActions = {
  schedulePickup(input: {
    orderId: string; deliveryId: string; pickupAt: string;
    provider: string; route: string;
  }): Promise<void>;               // -> status pickup_scheduled

  markPickedUp(input: {
    orderId: string; checkId: string; confirmedQtyG: number;
  }): Promise<void>;               // -> status picked_up, sets confirmed weight
};

type CoreFarmerActions = {
  verify(input: {
    farmerId: string; verifiedBy: string;
    method: 'cnic_check' | 'field_visit'; notes?: string;
  }): Promise<void>;
};

type PhotoSigner = { sign(key: string): Promise<string> };
```

Rules the modules rely on:

- throw an error with `statusCode` 400/401/403/404/409/422 for a rejected
  transition; the module maps it to a neutral `core_rejected` (5xx becomes 502)
  and never forwards core's message (it can contain PII).
- `markPickedUp` and `schedulePickup` must be idempotent per `checkId` /
  `deliveryId`: a retried request must not double-count.

## 5. Roles

Module routes re-check the role as defence in depth, using the names in
`packages/shared/src/enums.ts` (`buyer`, `ops`, `field_agent`). The JWT must
carry `role` and `id` (or `sub`):

| Role | Can |
| --- | --- |
| `buyer` | quote delivery, read own order's delivery |
| `field_agent` | list assignments, submit checks, request photo URLs, verify farmers |
| `ops` | everything a buyer/field_agent can, plus schedule and cancel deliveries |

A field agent currently sees every assignment for the collection point they
pass; scope it to `assignments.agent_id` once ops can assign routes.

## 6. Missing to make M2 honest

1. **Delivery distances** — the same coordinate gap as issue #6. Quotes accept
   `distanceKm`; without it they use the route average and say so.
2. **Object storage** (R2/S3) for check photos; `field` signs URLs, it does not
   upload.
3. **Bykea credentials and the transport adapter** (`createJob`/`cancelJob`).
   The module side is done and tested with a fake transport; `null` means ops
   books manually.
4. **Pilot delivery rates** (`delivery/fee.ts`) need ops validation.

## 7. Project config — already done on `main`

`apps/api/package.json` has `"type": "module"`, `zod`, `fastify` and vitest via
the root workspace. Module imports are extensionless to match the rest of the
API (`moduleResolution: "Bundler"`). Nothing here needs a tsconfig change.

Useful script once the wiring lands: `"test:modules": "vitest run src/modules"`.

## 8. Vercel deployment (trial, root files uncommitted)

Three trial deployments are live:

| Host | What | Source |
| --- | --- | --- |
| <https://kisanbol-api.vercel.app> | API; `/health`, `/v1/crops`, `/v1/collection-points` answer | this branch |
| <https://kisanbol-buyer.vercel.app> | buyer app, Expo web export | `wilayat/apps` (M0, demo fixtures) |
| <https://kisanbol-ops.vercel.app> | ops dashboard, Vite | `wilayat/apps` (M0, demo fixtures) |

The two apps use `src/demo.ts` fixtures and do **not** call the API yet, so the
deployment shows the product shape, not live data.

This is **not yet the project's deployment story**: the files below live at the
repo root, which Hassan owns, and no database is provisioned.

What the API trial does:

1. `deploy/vercel-entry.ts` imports `loadConfig()` and `buildServer()` from
   `apps/api/src`, readies Fastify once per warm instance, and hands the raw
   `http.Server` each request (Vercel has no long-lived listener, so
   `main.ts` is not used).
2. The server is bundled to one self-contained file, `api/index.js`, with
   esbuild (`--bundle --platform=node --target=node22 --format=esm`). Bare
   imports must be bundled: Vercel does not trace dependencies through pnpm's
   symlinked `node_modules` for a pre-built function, so leaving `fastify`
   external produced `ERR_MODULE_NOT_FOUND`.
3. Bundling CJS dependencies into an ESM bundle needs a real `require`, hence
   the banner
   `import { createRequire } from "node:module"; const require = createRequire(import.meta.url);`.
4. A `buildCommand` makes Vercel skip the `api/` function step, and writing the
   function after the build does not work, so the bundle must exist **before**
   `vercel deploy`.
5. `vercel.json` sets `outputDirectory: "public"` and scopes rewrites to
   `/health`, `/v1/*` and `/internal/*`. The catch-all rewrite used first made
   Vercel serve the **whole repository** as static files — `/apps/api/src/config.ts`
   and `packages/shared/src/index.ts` were downloadable. With `public/` as the
   output directory, everything outside it 404s and `/` serves
   `public/index.html` (a status page). Keep the rewrite list narrow.

Reproducible build (once the root files are owned):

```bash
npm i --no-save --prefix .vercel-deps fastify@5 zod@4   # or reuse the workspace
NODE_PATH=.vercel-deps/node_modules npx esbuild deploy/vercel-entry.ts \
  --bundle --platform=node --target=node22 --format=esm --outfile=api/index.js
```

Open items for core before this is production-ready:

1. **A database.** Production `DATABASE_URL` is a placeholder; only the two
   seed-backed modules answer. A managed Postgres (Neon/Vercel Postgres) plus
   `prisma migrate deploy` is needed before catalogue, delivery or field work.
2. **A real build.** Bundling `api/index.js` by hand is not a build pipeline.
   Adding esbuild to `apps/api` and a `build:vercel` script, or moving to a
   Node server host (Fly/Railway/VPS) keeps the bundling decision out of
   `api/`.
3. **Secrets.** `CNIC_ENC_KEY`, `CNIC_HASH_KEY` and `SERVICE_TOKEN` were
   generated for the trial and stored as Vercel project env vars; rotate them
   before pilot data touches the deployment.
4. **The voice service cannot run on Vercel** (long-lived `ws` server, local
   speech models). It needs its own host.

## 9. Open questions

1. Pilot district and final crop list (seed is a one-file swap).
2. AMIS/PITB machine-readable feed and permission to keep price history.
3. Price suggestion uplift: currently 15% over the mandi modal price, rounded to
   Rs 5/kg, never below modal. Needs validating with real buyer orders.
4. Bykea API credentials (M3).
5. Who runs the collection points (seed names are placeholders), and whether
   check-in weights are final or provisional until the buyer receives the crate.

## 10. Not done yet (by milestone)

- M2 module side: done — delivery quote/booking with manual fallback,
  collection points, field check-in with weight and photo rules, farmer
  verification. Blocked on §2–§4 above.
- M3: ratings, ops queues (payouts, disputes, handoffs).
- M4: metrics queries, pilot crop data, broader module tests.
