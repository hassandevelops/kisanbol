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

## 4. Project config

- Add `"type": "module"` to `apps/api/package.json` (Node currently warns).
- tsconfig needs `allowImportingTsExtensions: true` (or `rewriteRelativeImportExtensions`)
  because module imports use explicit `.ts` extensions so `node --test` runs
  without a build step.
- Suggested script: `"test:modules": "node --test src/modules"`.
- Dependency `zod` is used by `schema.ts`; `fastify` only as types in `index.ts`.

## 5. Open questions

1. Pilot district and final crop list (seed is a placeholder shaped for a
   one-file swap).
2. AMIS/PITB machine-readable feed and permission to keep price history.
3. Price suggestion uplift: currently 15% over the mandi modal price, rounded to
   Rs 5/kg, never below modal. Needs validating with real buyer orders.
4. Bykea API credentials (M3 delivery provider).

## 6. Not done yet (by milestone)

- M2: delivery booking (manual + Bykea), collection points, ops/field endpoints
  that call core services (`orders.schedulePickup`, `orders.markPickedUp`,
  `farmers.verify`).
- M3: ratings, ops queues (payouts, disputes, handoffs).
- M4: metrics queries, pilot crop data, broader module tests.
