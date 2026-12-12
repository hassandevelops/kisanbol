# Hassan: core (complex, sensitive) + lead

Branch: `hassan/core`. Read [CLAUDE.md](../../CLAUDE.md) first.

You own everything the app cannot run without: if your code breaks, onboarding, listing, ordering or payment stops. Everything else is built so that it can break without taking these down.

## You own
- `apps/voice/` — telephony, browser call simulator, WhatsApp webhook, local STT, the dialogue agent (local LLM), local TTS, SMS, call recording upload
- `apps/api/prisma/` — the database schema and migrations (Anjum's tables are added by PR to you)
- `apps/api/src/server.ts` — app wiring; registers Anjum's modules as Fastify plugins
- `apps/api/src/core/` — auth (OTP, JWT roles, service token); farmers + CNIC encryption; listings; checkout, orders + state machine; pg-boss jobs; payments, append-only ledger, payouts; disputes + refunds; `/internal/agent/*`
- `packages/shared/` — the API contract
- `docs/`, root config, `.github/`, CI, deployment; merging PRs into `main`

## Do not edit
`apps/api/src/modules/` (Anjum), `apps/buyer/`, `apps/ops/` (Wilayat). Ask them by issue.

## Core rules
- Core never imports from `modules/`. Expose service functions modules can call (`orders.markPickedUp`, `orders.schedulePickup`, `farmers.verify`, `payouts.confirmSent`) and validate every request inside them.
- Only core changes order status or money. Invalid transitions return 409.
- Money in paisa, weight in grams, CNIC encrypted (AES-256-GCM) + hashed; never log CNIC, wallet numbers or transcripts.
- Every value the agent saves carries `source_call_id`.
- Write tests for the state machine, ledger and payout maths before anything else in those areas.

## Voice agent rules
- Never write to the database from `apps/voice`; all saves go through `/internal/agent/*`.
- Read back every number before the save tool; save tools need `confirmed: true`.
- Convert maunds to grams and rupees to paisa before calling the API.
- Two misunderstandings in a row or "I want a person" → handoff.
- Module endpoints (e.g. mandi price) may fail: the agent carries on without them.
- The models run on this laptop during development; move them to an always-on GPU machine or server before the pilot.

## Checklist
**M0**
- [ ] CI (typecheck + test), Docker Compose Postgres, Prisma schema v0, API skeleton with `core/` + `modules/`
- [ ] `packages/shared` v0: enums, money/weight helpers, farmer + listing schemas
- [ ] `apps/voice` skeleton; local model serving (LLM server + Whisper + TTS); 20+ test clips

**M1**
- [ ] Auth: phone OTP, JWT roles, service token
- [ ] Farmer onboarding endpoint with CNIC encryption; listing endpoints; farmer context endpoint
- [ ] Call simulator; benchmark local vs cloud models in `apps/voice/BENCHMARK.md`; onboarding + listing voice flows

**M2**
- [ ] Checkout + orders, state machine, pg-boss jobs (offer call, retry, reassign, reminders)
- [ ] Ledger + COD; service functions for modules (schedule pickup, mark picked up, verify farmer)
- [ ] `POST /outbound/calls`; order offer with yes/no + keypad; reminders, weight and delivery notices

**M3**
- [ ] Wallet payment (sandbox); payout hold/release; payout confirmation; disputes + refunds
- [ ] WhatsApp voice notes; SMS receipts; payout + dispute calls; human handoff; call resume

**M4**
- [ ] Security review (CNIC, recordings with signed URLs, auth), backups, deploy
- [ ] Real telephony number; models on an always-on host; tune on recorded calls; ≤ 1.5 s first audio

## Lead duties
Review and merge Anjum's and Wilayat's PRs into `main`; run the Monday sync; keep docs current. Scope is heavy: if you fall behind, hand Anjum module-shaped pieces (e.g. SMS receipts, call cost reports) rather than core ones.
