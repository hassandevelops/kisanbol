# Handoff to Hassan (core)

Everything below is outside my ownership (`apps/api/src/modules`). Nothing here
has been edited on `anjum/backend`; this is the exact list of wiring and schema
work needed to make the modules live. Small PRs into `packages/shared` and
`apps/api/prisma` are welcome — I can open them from a sub-branch if you prefer.

## 1. `packages/shared` — move these contracts

The draft schemas are in each module's `schema.ts`. They are the contract the
buyer app, ops panel and voice agent mock against. Suggested names:

| File | Exports | Consumer |
| --- | --- | --- |
| `crops/schema.ts` | `CropGrade`, `Crop`, `CropListResponse` | buyer app, ops |
| `mandi/schema.ts` | `MandiPriceQuery`, `MandiPriceResponse` | voice agent |
| `catalogue/schema.ts` | `ListingQuery`, `ListingCard`, `ListingPage`, `FarmerShop` | buyer app |

Nothing in them renames or removes existing fields; it is additive.

## 2. Prisma — models and columns

### Crops (M0, needed by the seed and catalogue joins)

```prisma
model Crop {
  id          String      @id @default(uuid())
  slug        String      @unique
  nameEn      String      @map("name_en")
  nameUr      String      @map("name_ur")
  aliases     String[]
  grades      CropGrade[]
  listings    Listing[]
  mandiPrices MandiPrice[]

  @@map("crops")
}

model CropGrade {
  id            String  @id @default(uuid())
  cropId        String  @map("crop_id")
  crop          Crop    @relation(fields: [cropId], references: [id])
  slug          String
  nameEn        String  @map("name_en")
  nameUr        String  @map("name_ur")
  descriptionEn String  @map("description_en")
  descriptionUr String  @map("description_ur")
  sortOrder     Int     @map("sort_order")

  @@unique([cropId, slug])
  @@map("crop_grades")
}
```

Seed wiring in `apps/api/prisma/seed.ts`:

```ts
import { seedCrops } from '../src/modules/crops/seed.ts';

await seedCrops(prisma); // 6 crops, 18 grades, idempotent
```

The seed data is a placeholder until the pilot district is chosen
(`lib/crop-seed.ts` is the only file to edit; validation runs in tests).

### Mandi prices (M0/M1)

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

  @@unique([cropId, mandi, date])   // Prisma names this cropId_mandi_date
  @@index([district, date])
  @@map("mandi_prices")
}
```

`createPrismaMandiRepository` (`mandi/service.ts`) expects exactly these field
names and that composite unique key. `--apply` loads a Prisma client from
`KISANBOL_DB_MODULE`.

### Gaps the catalogue needs (decision required)

1. **`listings.created_at`** — the `newest` sort uses `createdAt`; the tech spec's
   key fields do not include it. Please add `created_at DateTime @default(now())`.
2. **Primary photo** — cards return `photoUrl`. There is no listing photo field
   in TECH_SPEC §4; tell me whether it will be `listings.photo_url` or a
   `listing_photos` table and I will select it accordingly.
3. **Distance filter has no data.** `farmers` has village/tehsil/district only,
   and the PRD promises "browse near me, filter by distance". Options:
   - add `lat`/`lng` (or a Postgres `point`) to `farmers` and `collection_points`,
     and I add a haversine prefilter; or
   - keep the MVP to district/tehsil matching (what the module does now) and
     change the PRD wording.
   Without one of these, "distance" cannot be implemented honestly.
4. **Ratings and orders completed** on the farmer page come from core tables
   (`ratings`, `orders`). The service takes them as aggregates from the
   repository, so no schema change is needed — just include them in the select.

## 3. `apps/api/src/server.ts` — register the plugins

```ts
import { cropsPlugin } from './modules/crops/index.ts';
import { mandiPlugin } from './modules/mandi/index.ts';
import { MandiService, createPrismaMandiRepository } from './modules/mandi/service.ts';
import { cataloguePlugin } from './modules/catalogue/index.ts';
import { createCatalogueService } from './modules/catalogue/service.ts';

await app.register(cropsPlugin); // seed-backed until a crop loader is injected
await app.register(mandiPlugin, {
  service: new MandiService(createPrismaMandiRepository(prisma)),
});
await app.register(cataloguePlugin, {
  service: createCatalogueService(catalogueRepository(prisma)),
});
```

`catalogueRepository(prisma)` is the one piece I have not written because it
reads core tables. It must implement:

```ts
findListings(query)  // select the ListingRow fields from catalogue/query.ts
countListings(query) // same where clause
findFarmerShop(id)   // farmer + rating aggregate + completed orders + live listings
```

The `ListingRow`/`FarmerShopRow` types in `catalogue/query.ts` are the exact
shape; select only those columns (no CNIC, wallet or transcript fields).

Auth: the module routes assume the server's JWT/role guard runs before them for
`/v1/*`; `/internal/agent/mandi-price` needs the service token like the other
`/internal/agent/*` routes.

## 4. M2: delivery, collection points and field checks

These are written and tested but need the tables below plus core actions
injected. The module code is in `delivery/`, `collection-points/` and `field/`.

### 4.1 Prisma models

```prisma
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
  // Courier contacts: needed to hand the parcel over, never returned in lists.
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

`DeliveryRepository`/`FieldRepository` (`delivery/service.ts`,
`field/service.ts`) are the exact interfaces; both are small Prisma adapters.
Store `photoKeys`, not URLs — `field` signs a short-lived URL per request.

### 4.2 Core actions the modules call

The modules take these as plain objects (`lib/core-services.ts`), so core keeps
every transition. Implement them in core and pass them at registration:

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

### 4.3 Server wiring

```ts
import { deliveryPlugin } from './modules/delivery/index.ts';
import { createDeliveryService } from './modules/delivery/service.ts';
import { createProviderRegistry } from './modules/delivery/provider.ts';
import { collectionPointsPlugin } from './modules/collection-points/index.ts';
import { fieldPlugin } from './modules/field/index.ts';
import { createFieldService } from './modules/field/service.ts';
import { createBykeaTransport } from './integrations/bykea.ts'; // core-side

const providers = createProviderRegistry({
  // null is valid: Bykea then answers 503 and ops books manually.
  bykeaTransport: env.BYKEA_API_KEY ? createBykeaTransport(env) : null,
});

await app.register(deliveryPlugin, {
  service: createDeliveryService({
    repo: deliveryRepository(prisma),
    providers,
    orders: coreOrderActions,
    bykeaEnabled: env.BYKEA_API_KEY !== undefined,
  }),
});

await app.register(collectionPointsPlugin, {
  getPoints: async () => prisma.collectionPoint.findMany(),
});

await app.register(fieldPlugin, {
  service: createFieldService({
    repo: fieldRepository(prisma),
    orders: coreOrderActions,
    farmers: coreFarmerActions,
    photos: env.R2_BUCKET ? r2Signer(env) : undefined,
  }),
});
```

`collectionPointsPlugin` works from the seed without a database; replace
`getPoints` when the table exists. Seed the two placeholder points from
`collection-points/data.ts`.

### 4.4 Roles

Module routes re-check the role as defence in depth, so the JWT must carry
`role` (and `id`/`sub`):

| Role | Can |
| --- | --- |
| `buyer` | quote delivery, read own order's delivery |
| `field` | list assignments, submit checks, request photo URLs, verify farmers |
| `ops` | everything a buyer/field can, plus schedule and cancel deliveries |
| `admin` | as ops |

A field agent currently sees every assignment for the collection point they
pass; scope it to the agent (`assignments.agent_id`) once routes are assigned.

### 4.5 Still missing for M2 to be honest

1. **Delivery distances.** Same gap as issue #6: quotes accept `distanceKm`,
   but core has no coordinates to compute it. Until then the app sends an
   estimate or the quote falls back to the route average and says so.
2. **Object storage** (R2/S3) for check photos; the module signs URLs but
   does not upload.
3. **Bykea credentials and the transport adapter** (`createJob`/`cancelJob`);
   the module side is done and tested with a fake transport.
4. **Pilot delivery rates** (`delivery/fee.ts`) need ops validation.

## 5. Project config

- Add `"type": "module"` to `apps/api/package.json` (Node currently warns).
- tsconfig needs `allowImportingTsExtensions: true` (or `rewriteRelativeImportExtensions`)
  because module imports use explicit `.ts` extensions so `node --test` runs
  without a build step.
- Suggested script: `"test:modules": "node --test src/modules"`.
- Dependency `zod` is used by `schema.ts`; `fastify` only as types in `index.ts`.

## 6. Open questions

1. Pilot district and final crop list (seed is a placeholder shaped for a
   one-file swap).
2. AMIS/PITB machine-readable feed and permission to keep price history.
3. Price suggestion uplift: currently 15% over the mandi modal price, rounded to
   Rs 5/kg, never below modal. Needs validating with real buyer orders.
4. Bykea API credentials (M3 delivery provider).
5. Who runs the collection points (seed names are placeholders), and whether
   check-in weights are final or provisional until the buyer receives the crate.

## 7. Not done yet (by milestone)

- M2 module side: done — delivery quote/booking with manual fallback,
  collection points, field check-in with weight and photo rules, farmer
  verification. Blocked on 4.1–4.5 above.
- M3: ratings, ops queues (payouts, disputes, handoffs).
- M4: metrics queries, pilot crop data, broader module tests.
