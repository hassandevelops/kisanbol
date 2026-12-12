# Hassan: voice agent + integration lead

Branch: `hassan/voice-agent`. Read [CLAUDE.md](../../CLAUDE.md) first.

## You own
- `apps/voice/` — telephony, browser call simulator, WhatsApp webhook, local STT, the dialogue agent (local LLM), local TTS, SMS, call recording upload
- `docs/`, root `package.json`, `pnpm-workspace.yaml`, `.github/`
- Merging PRs into `main` and keeping `main` running

## Do not edit
`apps/api/`, `packages/shared/` (Anjum), `apps/buyer/`, `apps/ops/` (Wilayat). Need a new field or endpoint? Open an issue or a PR on `packages/shared` and tag Anjum.

## Runs on this machine
The voice service and its models (STT, LLM, TTS) run locally on your laptop during development. Anjum and Wilayat don't need the models: they test against your simulator or a mock of `POST /outbound/calls`. Before the pilot, move the models to an always-on GPU machine or server, since calls stop when the laptop is off.

## You consume
- `/internal/agent/*` on the API with the service token. These endpoints are the LLM's tools ([TECH_SPEC §6](../TECH_SPEC.md#6-service-boundaries-the-contract-between-members)). Until one lands, mock it from its Zod schema.

## You provide
- `POST /outbound/calls` — the API asks you to call a farmer (order offer, reminder, weight confirmed, delivered, payout sent, dispute result)

## Rules specific to the agent
- Never write to the database; all saves go through the API.
- Read back every number before the save tool; save tools need `confirmed: true`.
- Convert maunds to grams and rupees to paisa before calling the API.
- Two misunderstandings in a row or "I want a person" → handoff.
- Never log CNIC or wallet numbers; transcripts go to the API's `calls` record, not app logs.
- Track cost per call (compute time for local models; tokens, STT/TTS seconds and telephony minutes for cloud services).

## Checklist
**M0**
- [ ] `apps/voice` Fastify + ws skeleton, `.env.example`
- [ ] Set up local model serving on this machine (LLM server + Whisper + TTS)
- [ ] Record 20+ test clips (Urdu + one regional language, mixed speech, noisy background)

**M1**
- [ ] Browser call simulator (mic → WebSocket → pipeline → audio back)
- [ ] Benchmark local STT, TTS and LLM against cloud options (Claude for the LLM) on the clips: accuracy, tool-call reliability, first-audio latency; write results in `apps/voice/BENCHMARK.md`; pick
- [ ] Onboarding flow (language, consent, name, location, CNIC digit by digit, crops, wallet, summary)
- [ ] Listing flow (qty in kg/maund, grade, dates, mandi price suggestion, read-back)

**M2**
- [ ] `POST /outbound/calls`; order offer with yes/no + keypad 1/2
- [ ] Pickup reminder, confirmed weight, delivered notices

**M3**
- [ ] WhatsApp voice notes in/out, photos forwarded to API
- [ ] SMS receipts; payout + "where is my money?"; dispute result call
- [ ] Human handoff; resume a dropped call

**M4**
- [ ] Real telephony number (Twilio test number, then Pakistani short number)
- [ ] Move models to an always-on host; tune prompts on recorded pilot calls; latency ≤ 1.5 s first audio; cost per call report

## Lead duties
Review and merge Anjum's and Wilayat's PRs into `main`; run the Monday sync; keep docs current.
