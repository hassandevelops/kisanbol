# Backend modules (`apps/api/src/modules`)

Non-critical backend features, owned by Anjum on `anjum/backend`. A failure in
any module must leave onboarding, listing, ordering and payment working
(CLAUDE.md rule 5).

## Layout

```
modules/
├── lib/            shared helpers: units, typed errors, privacy, crop seed/matching
├── crops/          crops + grades seed, GET /v1/crops, spoken-name matching
├── mandi/          AMIS import, GET /internal/agent/mandi-price, price suggestion
├── catalogue/      GET /v1/listings, GET /v1/farmers/:id/shop (read-only)
└── HANDOFF.md      what Hassan must add (Prisma, shared schemas, server wiring)
```

Every module is a Fastify plugin with the same shape:

| File | Purpose |
| --- | --- |
| `index.ts` | routes only; validates, calls the service, maps errors |
| `service.ts` | business logic; no HTTP, no direct DB access |
| `schema.ts` | draft Zod contract (to be moved to `packages/shared`) |
| `*.test.ts` | `node --test` tests, no network, no database |

Dependencies are **injected** (`getCrops`, `MandiService`, `CatalogueService`)
so the server owns Prisma wiring and the module stays testable.

## Rules this code follows

- Money is integer paisa, weight is integer grams; conversion helpers live in
  `lib/units.ts`.
- Errors are `ModuleError` with a stable code and status. Callers degrade; a
  missing mandi price never blocks a call.
- No module imports another module. Shared code goes in `lib/` or
  `packages/shared`.
- Never return or log CNIC, wallet numbers, full phone numbers or transcripts.
  The farmer page gets `phoneMasked` only.
- No business logic the core owns: catalogue reads listings; delivery/orders
  will call core service functions, never write status or money themselves.

## Run the tests

Node 22+ strips TypeScript types natively, so there is no build step:

```bash
node --test apps/api/src/modules
```

The modules import `zod` (contract drafts) and `fastify` types; those are only
needed by `index.ts`/`schema.ts`, not by the tests. Once `apps/api/package.json`
exists, add `"type": "module"` to silence Node's module-type warning and
`allowImportingTsExtensions` to the API tsconfig.

## Routes in this milestone

| Route | Module | Status |
| --- | --- | --- |
| `GET /v1/crops` | crops | works from the seed; handler injectable |
| `GET /v1/crops/:slug` | crops | works from the seed |
| `GET /internal/agent/mandi-price?cropId=&district=&date=` | mandi | needs `MandiService` injected |
| `GET /v1/listings` | catalogue | needs `CatalogueService` injected |
| `GET /v1/farmers/:farmerId/shop` | catalogue | needs `CatalogueService` injected |

Next milestones: delivery (manual + Bykea), collection points, ratings, ops and
field endpoints, metrics queries.
