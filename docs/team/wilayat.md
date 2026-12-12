# Wilayat: buyer app + ops panel

Branch: `wilayat/apps`. Read [CLAUDE.md](../../CLAUDE.md) first.

## You own
- `apps/buyer/` — Expo (React Native) buyer app, Android first; Personal and Business modes; Urdu + English
- `apps/ops/` — React + Vite web app: ops panel (support, manual delivery booking, payouts, disputes, handoff queue) and mobile field-agent pages under `/field/*` (verify farmer, photos, weight + grade at collection point)

## Do not edit
`apps/api/` (core: Hassan, modules: Anjum), `packages/shared/` and `apps/voice/` (Hassan). Need a new field or endpoint? Open an issue and tag its owner (see [CLAUDE.md](../../CLAUDE.md)).

## You consume
- `/v1/*` on the API with JWT (roles `buyer`, `ops`, `field_agent`). Types come from `packages/shared`; until an endpoint lands, mock it from its schema.

## Rules specific to the apps
- No business logic that the API owns (prices, fees, order status changes). Show what the API returns; send requests.
- Display money from paisa and weight from grams using the shared helpers.
- Never show full CNIC or wallet numbers; the API returns masked values.
- Every screen works in Urdu (right-to-left) and English.

## Checklist
**M0**
- [ ] Expo app skeleton, navigation, i18n (ur/en, RTL)
- [ ] Vite ops app skeleton, role-based routing
- [ ] Sketch key screens: browse, farmer page, cart, tracking; ops farmer list, orders, delivery booking

**M1**
- [ ] OTP login in both apps
- [ ] Browse (filters: crop, distance, price, ready date) + farmer shop page with verified badge and price transparency
- [ ] Ops: farmer list + verification

**M2**
- [ ] Cart, delivery slot + address, fee shown before paying, COD checkout, order tracking
- [ ] Ops: orders board, manual delivery booking; field pages for weight, grade, photos

**M3**
- [ ] Wallet payment; ratings; report a problem with photo
- [ ] Business mode: sign-up (name, address, optional NTN), multi-farmer basket, early-morning slots
- [ ] Ops: payout confirmation, dispute resolution, human-handoff queue

**M4**
- [ ] Urdu/English polish, empty/error states, Android release build for pilot buyers
