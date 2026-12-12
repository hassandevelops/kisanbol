# KisanBol: master project context

KisanBol is a voice-first farm-to-buyer marketplace for Pakistan. Farmers only talk (phone call or WhatsApp voice note) to an AI voice agent; buyers (households, restaurants, grocery stores) order in a mobile app; delivery runs on partner couriers.

- Product requirements: [docs/PRD.md](docs/PRD.md)
- How we build it (stack, data model, contracts, milestones): [docs/TECH_SPEC.md](docs/TECH_SPEC.md). Wins over the PRD where they differ.
- Who does what and the git workflow: [docs/WORKPLAN.md](docs/WORKPLAN.md)

## Team and ownership

| Member | Branch | Owns (may edit) | Personal context |
| --- | --- | --- | --- |
| Hassan (lead, core) | `hassan/core` | `apps/voice/`, `apps/api/prisma/`, `apps/api/src/core/`, `apps/api/src/server.ts`, `packages/shared/`, `docs/`, root config, `.github/` | [docs/team/hassan.md](docs/team/hassan.md) |
| Anjum | `anjum/backend` | `apps/api/src/modules/` | [docs/team/anjum.md](docs/team/anjum.md) |
| Wilayat | `wilayat/apps` | `apps/buyer/`, `apps/ops/` | [docs/team/wilayat.md](docs/team/wilayat.md) |

**Before doing anything, find out which member you are working for** (ask if unclear, or check `git branch --show-current`), then read that member's file in `docs/team/`. Only edit paths that member owns. If a change is needed in someone else's area, write it up as a note or issue for that member instead of editing their files.

## Rules that keep work from clashing

1. Work on your own branch; never commit to `main` directly. Hassan merges PRs into `main`.
2. Members talk to each other's code only over HTTP, using the schemas in `packages/shared`. Never import from another app.
3. Changing `packages/shared` (the contract) needs a PR that the consuming member reviews. Add fields; don't rename or remove without agreement.
4. Only `apps/api` writes to the database. Voice and apps request changes through endpoints.
5. **Core vs modules:** `apps/api/src/core/` (Hassan) holds everything the app cannot run without: auth, farmer identity + CNIC, listings, orders and their status, payments, ledger, payouts, disputes, jobs, the voice agent endpoints. `apps/api/src/modules/` (Anjum) holds features the app survives without. Modules may call core service functions; core never imports a module. Only core changes order status or money. A broken module must leave onboarding, listing, ordering and payment working.
6. Callers of a module endpoint (voice agent, apps) handle its failure gracefully, e.g. no mandi price → the farmer names his own price.
7. Pull `main` into your branch at least daily: `git fetch && git merge origin/main`.

## Invariants (all code)

- Money is integer paisa; weight is integer grams. Convert maunds (1 maund = 40 kg) at the edge.
- Phone numbers in E.164 (`+92…`). A farmer's phone number is their account.
- CNIC is encrypted at rest; never log CNIC, wallet numbers or full transcripts.
- Every value the voice agent saves links to the call it came from (`source_call_id`).
- Every number the agent saves is read back to the farmer and confirmed first.
- Secrets live in `.env` files, never committed. Keep `.env.example` up to date.

## Stack in one line

TypeScript everywhere, pnpm workspaces. API: Fastify + Prisma + Postgres + pg-boss. Voice: Fastify + ws, running on Hassan's machine; speech and LLM models run locally there (Claude as the benchmark/fallback). Buyer: Expo. Ops: React + Vite. Contract: Zod in `packages/shared`.
