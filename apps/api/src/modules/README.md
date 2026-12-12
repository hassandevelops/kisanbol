# Backend modules (`apps/api/src/modules`)

Non-critical backend features, owned by Anjum on `anjum/backend`. A failure in
any module must leave onboarding, listing, ordering and payment working
(CLAUDE.md rule 5).

## Layout

```
modules/
├── lib/                shared helpers: units, typed errors, privacy, actor,
│                       core-service seams, crop seed/matching
├── crops/              crops + grades seed, GET /v1/crops, spoken-name matching
├── mandi/              AMIS import, GET /internal/agent/mandi-price, suggestion
├── catalogue/          GET /v1/listings, GET /v1/farmers/:id/shop (read-only)
├── collection-points/  seeded collection points, GET /v1/collection-points
├── delivery/           fee quote, manual + Bykea partners, schedule/cancel
├── field/              agent assignments, check-in (weigh + photo), verify farmer
└── HANDOFF.md          what Hassan must add (Prisma, shared schemas, wiring)
```

Every module is a Fastify plugin with the same shape:

| File | Purpose |
| --- | --- |
| `index.ts` | routes only; validates, checks the role, calls the service, maps errors |
| `service.ts` | business logic; no HTTP, no direct DB access |
| `schema.ts` | draft Zod contract (to be moved to `packages/shared`) |
| `*.test.ts` | `node --test` tests, no network, no database |

Dependencies are **injected** (`getCrops`, `MandiService`, `CatalogueService`,
`DeliveryService`, `FieldService`, core action objects) so the server owns
Prisma, providers and auth, and the modules stay testable.

## Rules this code follows

- Money is integer paisa, weight is integer grams; conversion helpers live in
  `lib/units.ts`.
- Errors are `ModuleError` with a stable code and status. Callers degrade; a
  missing mandi price never blocks a call.
- No module imports another module. Shared code goes in `lib/` or
  `packages/shared`.
- Modules never write order status, payments or the ledger. `delivery` and
  `field` call the injected core actions (`orders.schedulePickup`,
  `orders.markPickedUp`, `farmers.verify`); core validates every transition.
- Never return or log CNIC, wallet numbers, full phone numbers or transcripts.
  Farmer pages get `phoneMasked`; courier contacts stay with the delivery
  record and never appear in a list response.
- A module failure must not leave a half-done external action. If core rejects
  a pickup, the courier booking is cancelled; if core rejects a check-in, no
  check row is written.

## Run the tests

Node 22+ strips TypeScript types natively, so there is no build step:

```bash
node --test apps/api/src/modules
```

The modules import `zod` (contract drafts) and `fastify` types; those are only
needed by `index.ts`/`schema.ts`, not by the tests. Once `apps/api/package.json`
exists, add `"type": "module"` to silence Node's module-type warning and
`allowImportingTsExtensions` to the API tsconfig.

## Delivery pricing (placeholder, ops must tune)

`delivery/fee.ts` holds the only rate table:

| Route | Base | Per km | Per kg | Used for |
| --- | --- | --- | --- | --- |
| A | Rs 150 | Rs 40 | Rs 3 | direct delivery within 30 km |
| B | Rs 250 | Rs 15 | Rs 2 | via a collection point |
| C | Rs 800 | Rs 60 | Rs 0.5 | bulk (≥ 200 kg) |

Fees round to Rs 5, never go below Rs 150, and an early-morning slot adds
Rs 100. When the caller has no distance, the quote uses the route average and
sets `distanceEstimated: true` so the app can say "approximate". The farmer
never pays transport; the buyer sees the fee before paying.

## Routes in this milestone

| Route | Module | Guard |
| --- | --- | --- |
| `GET /v1/crops`, `GET /v1/crops/:slug` | crops | any signed-in user |
| `GET /internal/agent/mandi-price?cropId=&district=&date=` | mandi | service token |
| `GET /v1/listings`, `GET /v1/farmers/:farmerId/shop` | catalogue | any signed-in user |
| `GET /v1/collection-points`, `GET /v1/collection-points/:id` | collection-points | any signed-in user |
| `POST /v1/deliveries/quote` | delivery | buyer/ops |
| `GET /v1/orders/:orderId/delivery` | delivery | buyer/ops |
| `POST /internal/ops/deliveries` | delivery | ops |
| `POST /internal/ops/deliveries/:orderId/cancel` | delivery | ops |
| `GET /v1/field/assignments` | field | field/ops |
| `POST /internal/field/checks` | field | field/ops |
| `POST /internal/field/checks/:checkId/photos` | field | field/ops |
| `POST /internal/field/farmers/:farmerId/verify` | field | field/ops |

Remaining milestones: ratings, ops queues (payouts, disputes, handoffs), metrics
queries, and the Prisma repositories for the tables listed in `HANDOFF.md`.
