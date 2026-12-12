# KisanBol: master project context

KisanBol is a voice-first farm-to-buyer marketplace for Pakistan. Farmers only talk (phone call or WhatsApp voice note) to an AI voice agent; buyers (households, restaurants, grocery stores) order in a mobile app; delivery runs on partner couriers.

- Product requirements: [docs/PRD.md](docs/PRD.md)
- How we build it (stack, data model, contracts, milestones): [docs/TECH_SPEC.md](docs/TECH_SPEC.md). Wins over the PRD where they differ.
- Who does what and the git workflow: [docs/WORKPLAN.md](docs/WORKPLAN.md)

## Team and ownership

| Member | Branch | Owns (may edit) | Personal context |
| --- | --- | --- | --- |
| Hassan (lead, integrator) | `hassan/voice-agent` | `apps/voice/`, `docs/`, root config, `.github/` | [docs/team/hassan.md](docs/team/hassan.md) |
| Anjum | `anjum/backend` | `apps/api/`, `packages/shared/` | [docs/team/anjum.md](docs/team/anjum.md) |
| Wilayat | `wilayat/apps` | `apps/buyer/`, `apps/ops/` | [docs/team/wilayat.md](docs/team/wilayat.md) |

**Before doing anything, find out which member you are working for** (ask if unclear, or check `git branch --show-current`), then read that member's file in `docs/team/`. Only edit paths that member owns. If a change is needed in someone else's area, write it up as a note or issue for that member instead of editing their files.

## Rules that keep work from clashing

1. Work on your own branch; never commit to `main` directly. Hassan merges PRs into `main`.
2. Members talk to each other's code only over HTTP, using the schemas in `packages/shared`. Never import from another app.
3. Changing `packages/shared` (the contract) needs a PR that the consuming member reviews. Add fields; don't rename or remove without agreement.
4. Only `apps/api` writes to the database and changes order status. Voice and apps request changes through endpoints.
5. Pull `main` into your branch at least daily: `git fetch && git merge origin/main`.

## Invariants (all code)

- Money is integer paisa; weight is integer grams. Convert maunds (1 maund = 40 kg) at the edge.
- Phone numbers in E.164 (`+92…`). A farmer's phone number is their account.
- CNIC is encrypted at rest; never log CNIC, wallet numbers or full transcripts.
- Every value the voice agent saves links to the call it came from (`source_call_id`).
- Every number the agent saves is read back to the farmer and confirmed first.
- Secrets live in `.env` files, never committed. Keep `.env.example` up to date.

## Stack in one line

TypeScript everywhere, pnpm workspaces. API: Fastify + Prisma + Postgres + pg-boss. Voice: Fastify + ws, running on Hassan's machine; speech and LLM models run locally there (Claude as the benchmark/fallback). Buyer: Expo. Ops: React + Vite. Contract: Zod in `packages/shared`.
