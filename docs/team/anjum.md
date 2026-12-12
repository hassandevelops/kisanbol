# Anjum: backend modules

Branch: `anjum/backend`. Read [CLAUDE.md](../../CLAUDE.md) first.

You build backend features the app can survive without. If one of your modules breaks, that feature stops, but farmers can still onboard and list, and buyers can still order and pay. Keep it that way.

## You own
- `apps/api/src/modules/` — one folder per module, each a Fastify plugin:
  - `catalogue/` — browse listings (filters: crop, distance, price, ready date), farmer shop page (read-only)
  - `crops/` — crops + grades seed data for the pilot district
  - `mandi/` — mandi price import + `/internal/agent/mandi-price` suggested price
  - `ratings/` — buyer ratings of orders and farmers
  - `delivery/` — manual booking by ops, Bykea provider, delivery fee quote, tracking
  - `collection-points/`
  - `ops/`, `field/` — endpoints for the ops panel and field pages (verify farmer, photos, weight + grade, queues), calling core service functions
  - `metrics/` — queries for the PRD success metrics

## Do not edit
`apps/api/src/core/`, `apps/api/prisma/`, `apps/api/src/server.ts`, `packages/shared/`, `apps/voice/`, `docs/`, root config (Hassan); `apps/buyer/`, `apps/ops/` (Wilayat).

Need a new table, a schema field, or a new core service function? Open a small PR or issue for Hassan. Add the Zod schema for each of your endpoints to `packages/shared` by PR before you build it.

## Module rules
- Read core tables freely; write only your own tables. Changes to orders, money or farmer status go through core service functions (e.g. `orders.schedulePickup`, `orders.markPickedUp`, `farmers.verify`).
- Never import one module from another; share through core or `packages/shared`.
- Return clear errors; callers are built to carry on if your endpoint fails.
- Each module has its own tests.

## Checklist
**M0**
- [ ] Crops + grades seed for the pilot district
- [ ] Find a mandi price data source (e.g. Punjab agricultural market information) and write the import script
- [ ] `catalogue/` module skeleton

**M1**
- [ ] Browse listings + farmer page endpoints
- [ ] Mandi price import + suggested-price endpoint

**M2**
- [ ] Manual delivery booking + fee quote; collection points
- [ ] Ops + field endpoints: verify farmer, photos, weight + grade at collection point

**M3**
- [ ] Ratings; Bykea delivery provider
- [ ] Read endpoints for ops queues: payouts to send, disputes, handoffs

**M4**
- [ ] Metrics queries for PRD success metrics; pilot crop data; module tests
