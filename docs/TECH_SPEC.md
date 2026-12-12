# KisanBol technical spec

Turns [PRD.md](PRD.md) into a buildable MVP for a three-person team. Where the two disagree, this file wins.

## 1. Decisions that change or narrow the PRD

| PRD says | MVP build does | Why |
| --- | --- | --- |
| Field agent Android app | Mobile web pages inside the ops panel (`/field/*`), using the phone camera through `<input capture>` | One less app to build and ship; staff-only, a few users |
| Payout to wallet automatically | Backend computes the payout. Ops confirms it in the ops panel after sending it from the business wallet. Swap in the JazzCash/Easypaisa disbursement API once the merchant account is live | Disbursement APIs need signed business accounts; the money record and states stay the same |
| Telephony with a Pakistani short number | Phase 1: browser **call simulator** (mic over WebSocket). Phase 2: Twilio Media Streams on a test number. Pakistani short number via a local provider before the pilot | Lets the voice loop be built and tested on day one without a telecom contract |
| inDrive / Yango / Bykea | `manual` (ops enters the booking) and `bykea` providers only. inDrive/Yango are added once partnerships exist | Only Bykea has an open API |
| Buyer card payments | Wallet (JazzCash/Easypaisa sandbox) + cash on delivery. Cards after the pilot | Fewer gateway integrations for the pilot |
| Recurring orders, invoices, payment terms | Out of MVP (PRD "Later") | Already marked later in the PRD |

## 2. Stack

One TypeScript monorepo (pnpm workspaces). One language across the team means everyone can review everyone else's PRs.

| Part | Choice |
| --- | --- |
| Backend API | Node 22, Fastify, Zod validation, Prisma ORM, PostgreSQL 16 |
| Background jobs | pg-boss (job queue inside Postgres: order timeouts, call retries, payout holds). No Redis |
| Voice service | Node 22, Fastify + `ws`. Runs on Hassan's machine, next to the locally hosted models |
| LLM | Locally hosted open-weight model on Hassan's machine (served by e.g. Ollama or llama.cpp), streamed, with tool calling. In M1 benchmark it against Claude (`claude-opus-5-5` at low effort) on recorded calls; pick by the 1.5 s first-audio budget and call success rate. Claude stays the fallback if the local model can't handle Urdu/Punjabi or tool calls reliably |
| Speech-to-text / text-to-speech | Benchmark in M1 on real recorded Urdu + Punjabi/Saraiki speech. Local first: Whisper (faster-whisper / whisper.cpp) for STT, a local Urdu-capable TTS (e.g. Meta MMS-TTS) for speech. Cloud comparison: Google / Azure (ur-PK) / ElevenLabs. Pick one STT and one TTS |
| WhatsApp | WhatsApp Business Cloud API (webhook for voice notes and photos) |
| SMS | Twilio SMS for development; local SMS gateway for the pilot |
| Buyer app | Expo (React Native), Android first, iOS from the same code |
| Ops panel + field pages | React + Vite web app |
| Shared contract | `packages/shared`: Zod schemas + TypeScript types for every API request/response, enums and state machines |
| Files | S3-compatible storage (Cloudflare R2) for recordings and photos, private buckets, signed URLs |
| Auth | Phone OTP (SMS) → JWT. Roles: `buyer`, `ops`, `field_agent`. Voice service calls the API with a service token |
| Hosting | One small VPS or Railway/Fly: api, voice, Postgres. Ops panel as static files |

## 3. Repository layout and owners

```
kisanbol/
├── apps/
│   ├── api/
│   │   ├── prisma/          Hassan   DB schema + migrations
│   │   ├── src/server.ts    Hassan   app wiring; registers modules as Fastify plugins
│   │   ├── src/core/        Hassan   auth, farmers + CNIC, listings, orders + state machine, jobs,
│   │   │                             checkout, payments, ledger, payouts, disputes, /internal/agent/*
│   │   └── src/modules/     Anjum    catalogue browse, farmer page, crops/grades, mandi prices,
│   │                                 ratings, delivery (manual, bykea), collection points, ops/field routes
│   ├── voice/        Hassan   telephony, WhatsApp, local STT/LLM/TTS, agent, SMS, simulator
│   ├── buyer/        Wilayat Expo buyer app (personal + business modes)
│   └── ops/          Wilayat ops panel + field-agent pages
├── packages/
│   └── shared/       Hassan   API contract (Zod), enums, units; Anjum adds schemas for module endpoints by PR
├── docs/             Hassan   PRD, tech spec, work plan, team contexts
├── CLAUDE.md         Hassan   master project context
└── package.json, pnpm-workspace.yaml, .github/   Hassan
```

**Core/module rule.** Core is what onboard → list → order → pay cannot run without. Modules may import core service functions (e.g. `orders.markPickedUp(orderId, confirmedQtyG)`); core never imports a module. Only core changes order status or money; it validates every transition a module requests. Delivery booking is a module: ops books (manual or Bykea) and then asks core to move the order to `pickup_scheduled`, so a broken Bykea integration falls back to manual booking without touching orders.

## 4. Data model (Postgres, owned by `apps/api`)

Invariants that hold everywhere:
- **Money** is integer paisa (`amount_paisa`). **Weight** is integer grams (`qty_g`). The voice agent converts maunds (1 maund = 40 kg) before calling the API.
- A phone number in E.164 (`+92…`) identifies a farmer.
- CNIC is stored encrypted (AES-256-GCM in the app, key from env) plus a hash for lookup.
- Every value the agent saves carries `source_call_id` (PRD audit requirement).

| Table | Key fields |
| --- | --- |
| `farmers` | id, phone, name, language, village, tehsil, district, cnic_enc, cnic_hash, wallet_provider, wallet_number, status (`pending_verification`/`verified`/`suspended`), source_call_id |
| `crops` | id, name_en, name_ur, grades (2–3 per crop, with farmer-language descriptions) |
| `listings` | id, farmer_id, crop_id, grade, qty_available_g, price_per_kg_paisa, ready_from, available_until, status (`live`/`sold_out`/`expired`/`withdrawn`), source_call_id |
| `buyers` | id, phone, name, mode (`personal`/`business`), business_name, ntn, addresses |
| `checkouts` | id, buyer_id, total_paisa, payment_method (`wallet`/`cod`), payment_status — one payment, many orders |
| `orders` | id, checkout_id, listing_id, farmer_id, qty_g, price_per_kg_paisa, route (`A`/`B`/`C`), status (see §5), confirmed_qty_g, attempt_no |
| `deliveries` | id, order_id, provider (`manual`/`bykea`), external_ref, fee_paisa, status, tracking_url, pickup_at |
| `collection_points` | id, name, district, location |
| `ledger_entries` | id, order_id, type (`buyer_paid`/`held`/`released_to_farmer`/`refund`/`courier_fee`/`platform_fee`), amount_paisa — append-only |
| `payouts` | id, farmer_id, amount_paisa, status (`pending`/`sent`/`failed`), wallet_ref, confirmed_by |
| `calls` | id, farmer_id, channel (`phone`/`whatsapp`/`simulator`), direction, recording_key, transcript, intent_summary, outcome, cost_micros, handed_off |
| `disputes` | id, order_id, reason, photo_key, resolution (`refund_full`/`refund_partial`/`redeliver`/`rejected`), resolved_by |
| `ratings` | order_id, stars, comment |
| `mandi_prices` | crop_id, mandi, date, min/max/modal price per kg paisa |

## 5. Order state machine (owned by `apps/api`)

```
pending_farmer ──yes──▶ accepted ──▶ pickup_scheduled ──▶ picked_up(confirmed_qty_g) ──▶ in_transit ──▶ delivered ──▶ completed (payout released)
      │ no / timeout x2                                                                                    │
      ▼                                                                                                    ▼
  reassigned (new order row for next farmer, attempt_no+1) or cancelled (buyer refunded)              disputed ──▶ resolved
```

- Timeouts and retries run as pg-boss jobs in the API: on `pending_farmer`, the API asks the voice service to call; no answer → retry after N min; second miss → reassign.
- Payout is released when the buyer confirms delivery or the dispute window (e.g. 24 h) passes. Payout uses `confirmed_qty_g`, not the ordered quantity.
- Only the API changes order status. The voice service and apps request transitions through endpoints; the API rejects invalid ones (409).

## 6. Service boundaries (the contract between members)

All request/response shapes live in `packages/shared`. Nobody calls another member's code directly; only over HTTP using these schemas.

**Voice → API** (`/internal/agent/*`, service token). These are exactly the LLM's tools:

| Endpoint | Purpose |
| --- | --- |
| `GET /internal/agent/farmers/by-phone/:phone` | Farmer context: profile, crops, last listing, pending orders, pending payouts (agent memory) |
| `POST /internal/agent/farmers` | Create profile from onboarding |
| `POST /internal/agent/listings` | Create listing |
| `POST /internal/agent/orders/:id/response` | Farmer accepts / rejects |
| `GET /internal/agent/payouts?farmerId=` | "Where is my money?" |
| `GET /internal/agent/mandi-price?cropId=&district=` | Today's mandi price + suggested platform price |
| `POST /internal/agent/calls` / `PATCH …/:id` | Record call, transcript, recording key, cost, handoff |

**API → Voice** (`POST /outbound/calls` on the voice service, service token): `{ farmerId, purpose: "order_offer" | "pickup_reminder" | "weight_confirmed" | "delivered" | "payout_sent" | "dispute_result", payload }`. Voice places the call (or sends WhatsApp/SMS) and reports the result back via `/internal/agent/*`.

**Apps → API** (`/v1/*`, JWT): auth OTP, browse listings (filters: crop, distance, price, ready date), farmer page, checkout + orders, tracking, ratings, disputes; ops/field routes under `/v1/ops/*` and `/v1/field/*` (role-checked): farmer verification, photos, weight/grade at collection point, manual delivery booking, payout confirmation, dispute resolution, call handoff queue.

## 7. Voice agent design (owned by `apps/voice`)

- Pipeline per turn: audio in → streaming STT → LLM (streamed, tools above, farmer context injected at call start) → TTS streamed back. Target first audio ≤ 1.5 s: start TTS on the first sentence, keep the system prompt + tool list stable so it can be cached.
- Every number (qty, price, CNIC, wallet) is read back and confirmed before the tool call that saves it. Enforced in code: save tools require a `confirmed: true` field the agent sets only after a yes.
- Keypad (DTMF) 1/2 and digits accepted wherever yes/no or a number is asked.
- Two failed understandings in a row, or a request for a person → handoff: call record flagged, appears in the ops panel queue.
- Dropped call: the conversation draft is stored per farmer; next call resumes it ("Last time we were listing tomatoes…").
- Consent line spoken and recorded at the start of every first call.
- Log tokens, STT/TTS seconds and telephony minutes per call into `calls.cost_micros` from day one.

## 8. Milestones

| Milestone | Done when | Hassan (core) | Anjum (modules) | Wilayat (screens) |
| --- | --- | --- | --- | --- |
| **M0 Setup** (week 1) | Everyone runs the repo locally; `packages/shared` v0 merged | Repo, CI, Docker Compose Postgres, Prisma schema v0, API skeleton with `core/` + `modules/`, shared contract v0; voice skeleton + local model serving; record 20+ test clips | Crops + grades seed for the pilot district; find a mandi price data source and write the import script; first module skeleton (catalogue) | Expo + Vite skeletons, design of key screens |
| **M1 Walking skeleton** (weeks 2–4) | Simulated call onboards a farmer and lists tomatoes; the listing shows in the buyer app | Auth OTP + JWT + service token; farmer onboarding with CNIC encryption; listing endpoints; simulator, model benchmark, onboarding + listing voice flows | Browse + farmer page endpoints; mandi prices import + suggested-price endpoint | Browse + farmer page in buyer app; ops login + farmer list |
| **M2 Orders end to end** (weeks 5–7) | A buyer orders, the farmer accepts by voice, ops books manual delivery, COD, delivered | Checkout, orders + state machine, pg-boss jobs, ledger, COD; outbound order calls, reminders, weight/delivery notices | Manual delivery booking, collection points, ops + field endpoints (verify farmer, photos, weight + grade) that call core | Cart/checkout/tracking; ops delivery booking; field weight/grade/photo pages |
| **M3 Money, WhatsApp, disputes** (weeks 8–10) | Wallet payment, payout confirmed, dispute resolved, WhatsApp voice notes work | Wallet sandbox, payout hold/release, disputes + refunds; WhatsApp voice notes, SMS receipts, payout + dispute calls, handoff, call resume | Ratings; Bykea delivery provider; read endpoints for ops queues (payouts, disputes, handoffs) | Wallet pay, ratings/disputes, business mode, ops payouts/disputes/handoff queue |
| **M4 Pilot hardening** (weeks 11–12) | 5 real farmers and 5 buyers complete orders | Security review (CNIC, recordings, auth), backups, deploy; real telephony number; move voice models to an always-on GPU machine or server; tune on recorded calls | Metrics queries for PRD success metrics; pilot crop data; module tests | Urdu/English polish, Android build for buyers |

Pilot gates from the PRD still apply: no new district until farmer price uplift and buyer repeat rate are shown.
