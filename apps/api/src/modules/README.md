# Backend modules (`apps/api/src/modules`)

Non-critical backend features, owned by Anjum on `anjum/backend`. A failure in
any module must leave onboarding, listing, ordering and payment working
(CLAUDE.md rule 5).

## Layout

```
modules/
├── index.ts            module list the server registers (owned by Anjum)
├── lib/                units, typed errors, privacy, actor, core-service seams,
│                       crop seed + spoken-name matching
├── crops/              crop DTOs, seedCrops(), GET /v1/crops
├── mandi/              AMIS import, GET /internal/agent/mandi-price, suggestion
├── catalogue/          GET /v1/listings, GET /v1/farmers/:id/shop (read-only)
├── collection-points/  seeded collection points, GET /v1/collection-points
├── delivery/           fee quote, manual + Bykea partners, schedule/cancel
├── field/              agent assignments, check-in (weigh + photo), verify farmer
└── HANDOFF.md          what core must add (Prisma, shared contracts, wiring)
```

Every module is a Fastify plugin with the same shape:

| File | Purpose |
| --- | --- |
| `index.ts` | routes only; validates, checks the role, calls the service, maps errors |
| `service.ts` | business logic; no HTTP, no direct DB access |
| `schema.ts` | draft Zod contract (to be moved to `packages/shared`) |
| `*.test.ts` | vitest tests, no network, no database |

Dependencies are **injected** (`getCrops`, `MandiService`, `CatalogueService`,
`DeliveryService`, `FieldService`, core action objects) so core owns Prisma,
providers and auth, and the modules stay testable.

## Rules this code follows

- Money is integer paisa, weight is integer grams; conversion helpers live in
  `lib/units.ts` and mirror `packages/shared/src/units.ts`.
- Errors are `ModuleError` with a stable code and status. Callers degrade; a
  missing mandi price never blocks a call.
- No module imports another module. Shared code goes in `lib/` or
  `packages/shared`.
- Modules never write order status, payments or the ledger. `delivery` and
  `field` call the injected core actions (`orders.schedulePickup`,
  `orders.markPickedUp`, `farmers.verify`) and core validates every transition.
- Never return or log CNIC, wallet numbers, full phone numbers or transcripts.
  Farmer pages get `phoneMasked`; courier contacts stay on the delivery record
  and never appear in a list response.
- A module failure must not leave a half-done external action. If core rejects
  a pickup, the courier booking is cancelled; if core rejects a check-in, no
  check row is written.

## Run the tests

```bash
pnpm --filter @kisanbol/api test        # vitest, from the repo root
pnpm --filter @kisanbol/api typecheck
```

The module tests are pure functions and in-memory fakes; they need no database
and no network. `apps/api/src/api.test.ts` covers the server itself.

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
| `GET /v1/crops`, `GET /v1/crops/:id` | crops | any signed-in user |
| `GET /internal/agent/mandi-price?cropId=&district=&date=` | mandi | service token |
| `GET /v1/listings`, `GET /v1/farmers/:farmerId/shop` | catalogue | any signed-in user |
| `GET /v1/collection-points`, `GET /v1/collection-points/:id` | collection-points | any signed-in user |
| `POST /v1/deliveries/quote` | delivery | buyer/ops |
| `GET /v1/orders/:orderId/delivery` | delivery | buyer/ops |
| `POST /internal/ops/deliveries` | delivery | ops |
| `POST /internal/ops/deliveries/:orderId/cancel` | delivery | ops |
| `GET /v1/field/assignments` | field | field_agent/ops |
| `POST /internal/field/checks` | field | field_agent/ops |
| `POST /internal/field/checks/:checkId/photos` | field | field_agent/ops |
| `POST /internal/field/farmers/:farmerId/verify` | field | field_agent/ops |

`crops` and `collection-points` are registered today (seed-backed, no DB).
Catalogue, mandi, delivery and field are registered once core injects their
repositories and actions — see `HANDOFF.md` §3–4.

Remaining milestones: ratings, ops queues (payouts, disputes, handoffs), metrics
queries, and the Prisma repositories for the tables listed in `HANDOFF.md`.
