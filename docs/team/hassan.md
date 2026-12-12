# Hassan: core backend + integration lead

Branch: `hassan/backend`. Read [CLAUDE.md](../../CLAUDE.md) first.

## You own
- `apps/api/` — Fastify API, Prisma schema + migrations, pg-boss jobs, payments, delivery providers
- `packages/shared/` — the API contract (Zod schemas, enums, unit helpers)
- `docs/`, root `package.json`, `pnpm-workspace.yaml`, `.github/`, CI, deployment

## Do not edit
`apps/voice/` (Anjum), `apps/buyer/` and `apps/ops/` (Wilayat). Open an issue for them instead.

## You provide
- `/internal/agent/*` for the voice service ([TECH_SPEC §6](../TECH_SPEC.md#6-service-boundaries-the-contract-between-members))
- `/v1/*` for the buyer app, ops panel and field pages
- Calls to the voice service's `POST /outbound/calls` from jobs
- The schema in `packages/shared` for each endpoint **before** you implement it

## Checklist
**M0**
- [ ] pnpm workspace, TypeScript base config, lint, CI (typecheck + test on PR)
- [ ] Docker Compose Postgres; Prisma schema v0 (farmers, crops, listings, buyers, calls)
- [ ] `packages/shared` v0: enums, money/weight helpers, farmer + listing schemas
- [ ] `.env.example`, seed script (crops + grades for pilot district)

**M1**
- [ ] Phone OTP auth + JWT roles; service-token auth for voice
- [ ] Farmer + listing internal endpoints; farmer context endpoint
- [ ] Browse listings + farmer page endpoints (`/v1`)
- [ ] Mandi prices table + seed/import + suggested price

**M2**
- [ ] Checkouts + orders, state machine with 409 on invalid transitions
- [ ] pg-boss jobs: offer call, retry, reassign, reminders
- [ ] Deliveries with `manual` provider; ops booking endpoints; collection points; weight confirmation
- [ ] Append-only ledger; COD

**M3**
- [ ] Wallet payment (sandbox); hold + release; payouts with ops confirmation
- [ ] Disputes, ratings; `bykea` delivery provider

**M4**
- [ ] CNIC encryption review, signed URLs for recordings/photos, backups
- [ ] Metrics queries for PRD success metrics; deploy

## Merging duty
Review and merge Anjum's and Wilayat's PRs into `main`; keep `main` running.
