# KisanBol

Voice-first farm-to-buyer marketplace for Pakistan. Start with [CLAUDE.md](CLAUDE.md), then your file in [docs/team/](docs/team/).

## Run locally

Needs Node 22+, pnpm 10 (`npm i -g pnpm@10`), and Docker or Podman.

```bash
pnpm install                       # also generates the Prisma client
pnpm db:up                         # Postgres 16 on localhost:5432
cp apps/api/.env.example apps/api/.env      # fill in the keys (see comments)
cp apps/voice/.env.example apps/voice/.env
pnpm --filter @kisanbol/api db:migrate      # apply migrations
pnpm dev:api                       # http://localhost:3000/health
pnpm dev:voice                     # http://localhost:3100/health
```

Checks (same as CI): `pnpm typecheck && pnpm test`.

| Path | What | Owner |
| --- | --- | --- |
| `packages/shared` | API contract: Zod schemas, enums, units | Hassan |
| `apps/api/src/core` | Core backend | Hassan |
| `apps/api/src/modules` | Backend modules | Anjum |
| `apps/voice` | Voice agent (local models, see `apps/voice/MODELS.md`) | Hassan |
| `apps/buyer`, `apps/ops` | Buyer app, ops panel | Wilayat |
