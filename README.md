<div align="center">

# 🌾 KisanBol

### *The farmer speaks. The market listens.*

**A voice-first marketplace connecting Pakistani farmers directly to households, restaurants and grocery stores, with no app, no typing and no middleman for the farmer.**

[![CI](https://github.com/hassandevelops/kisanbol/actions/workflows/ci.yml/badge.svg)](https://github.com/hassandevelops/kisanbol/actions/workflows/ci.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![Node](https://img.shields.io/badge/Node-22%2B-339933?logo=nodedotjs&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169e1?logo=postgresql&logoColor=white)
![Expo](https://img.shields.io/badge/Expo-Android%20%7C%20iOS%20%7C%20Web-000020?logo=expo&logoColor=white)
![Tests](https://img.shields.io/badge/tests-61%20passing-2f6b2f)

[Problem](#-the-problem) · [Solution](#-our-solution) · [Demo](#-see-it-working) · [Architecture](#-architecture) · [Run it](#-run-it-locally) · [Team](#-team)

</div>

---

## 🚜 The problem

Pakistani farmers receive a small share of what city buyers pay. Commission agents (*arhtis*) and wholesalers between the farm and the city keep most of the margin.

Farmer-to-buyer apps already exist, but **few farmers use them**. Many rural farmers can't read well or use smartphone apps confidently. Any product that asks a farmer to type, browse menus or upload photos loses most of them before the first sale.

## 💡 Our solution

**The farmer never opens an app. He just talks.**

He calls a number (or sends a WhatsApp voice note) in **Urdu, Punjabi, Saraiki, Sindhi or Pashto**, and an AI voice agent:

| The farmer says… | KisanBol does… |
| --- | --- |
| *"Mera naam Bashir hai, Basti Malook se…"* | Sets up his shop in under 5 minutes, CNIC read back digit by digit |
| *"Mere paas 3 mann tamatar hain"* | Converts 3 maunds → **120 kg**, asks quality, quotes **today's mandi rate** and suggests a fair price |
| *"Haan"* | Saves the listing only after he confirms the read-back, and it goes **live for buyers instantly** |
| *"Mera paisa kahan hai?"* | *(roadmap)* Reads his payouts to JazzCash / Easypaisa |

Buyers use a normal mobile app (**English and Urdu, right-to-left**) to browse produce from verified farmers near them, see prices next to the market rate, and order. Delivery runs on partner couriers (Bykea, inDrive, Yango) via village collection points, with no fleet of our own.

> **The promise the agent can say in one sentence:** *"You get the full price you agreed."* The farmer pays no commission.

---

## 📱 See it working

All screenshots were captured on a **real Android phone (Redmi Note 13 Pro, Android 16)** running against the live backend and database.

### The farmer: a phone call, nothing else

<table>
<tr>
<td align="center" width="50%"><img src="docs/screenshots/voice-listing-mandi-price.png" width="270" alt="Voice agent quotes mandi price"><br><b>"3 mann tamatar"</b> → 120 kg; agent quotes today's Multan mandi rate (Rs 95/kg) and suggests Rs 110</td>
<td align="center" width="50%"><img src="docs/screenshots/voice-listing-confirmed.png" width="270" alt="Listing confirmed by voice"><br>Every number is <b>read back</b>; the listing is saved only after <i>"haan"</i> and goes live</td>
</tr>
</table>

### The buyer: fresh produce, straight from the grower

<table>
<tr>
<td align="center"><img src="docs/screenshots/buyer-home.png" width="200" alt="Buyer home"><br>Home: personal & business modes</td>
<td align="center"><img src="docs/screenshots/buyer-listings.png" width="200" alt="Live listings"><br><b>Live listings</b> from the API, including produce listed by voice minutes earlier</td>
<td align="center"><img src="docs/screenshots/buyer-farmer-shop.png" width="200" alt="Farmer shop"><br>Farmer shop page</td>
<td align="center"><img src="docs/screenshots/buyer-urdu.png" width="200" alt="Urdu mode"><br>Full <b>Urdu, right-to-left</b> mode</td>
</tr>
</table>

### Operations

<table>
<tr>
<td align="center" width="35%"><img src="docs/screenshots/ops-panel.png" width="220" alt="Ops panel"></td>
<td>The <b>ops panel</b> is used by support staff and village field agents to verify farmers, check weight and quality at collection points, book deliveries and resolve disputes. It works on a phone, because field agents live in the field.<br><br><i>Current build: UI with sample data; its endpoints are milestone M2.</i></td>
</tr>
</table>

---

## 🏗 Architecture

**Two front doors, one backend.** A farmer's phone call and a buyer's tap end up as the same listings and orders.

```mermaid
flowchart LR
    subgraph Farmer["👨‍🌾 Farmer (no screen)"]
        Call["📞 Phone call / WhatsApp voice note"]
    end
    subgraph Voice["apps/voice: voice agent"]
        STT["Speech → text<br/>(Urdu, Punjabi, Saraiki)"]
        Agent["Dialogue engine<br/>confirm every number"]
        TTS["Text → speech"]
    end
    subgraph API["apps/api"]
        Core["🔒 Core<br/>farmers · CNIC · listings<br/>orders · payments"]
        Modules["🧩 Modules<br/>catalogue · crops<br/>mandi prices · delivery"]
    end
    DB[("PostgreSQL")]
    subgraph Apps["Screens"]
        Buyer["📱 Buyer app<br/>(Expo: Android/iOS/Web)"]
        Ops["🖥 Ops panel +<br/>field-agent pages"]
    end

    Call --> STT --> Agent --> TTS --> Call
    Agent -- "service token<br/>/internal/agent/*" --> Core
    Agent -. "mandi price" .-> Modules
    Core --> DB
    Modules -- "read" --> DB
    Modules -- "call core services" --> Core
    Buyer -- "/v1/*" --> Modules
    Ops -- "/v1/*" --> Modules
```

### What happens on a call

```mermaid
sequenceDiagram
    autonumber
    actor F as Farmer
    participant V as Voice agent
    participant C as Core API
    participant M as Mandi module
    participant B as Buyer app
    F->>V: "Mere paas 3 mann tamatar hain"
    V->>V: 3 maunds → 120,000 g
    V->>F: "What quality? 1 big & red, 2 mixed, 3 small"
    F->>V: "1"
    V->>M: GET mandi price (tomato, Multan)
    M-->>V: modal Rs 95/kg, suggest Rs 110
    V->>F: "Mandi rate Rs 95. We suggest Rs 110. Your price?"
    F->>V: "105"
    V->>F: "Confirm: tomato, 120 kg, Rs 105/kg. Correct?"
    F->>V: "Haan"
    V->>C: POST /internal/agent/listings (confirmed: true)
    C-->>V: 201 listing live
    B->>C: GET /v1/listings
    C-->>B: …tomato · 120 kg · Rs 105/kg
```

### Designed so a small team can't break the core

The backend is split by **risk**, not by feature:

| | `src/core/` 🔒 | `src/modules/` 🧩 |
| --- | --- | --- |
| Holds | Everything *onboard → list → order → pay* needs: farmer identity, encrypted CNIC, listings, orders, money | Features the app survives without: catalogue browse, crop data, mandi prices, delivery providers |
| Rule | Only core changes order status or money | May **read** core tables and **call** core services; core never imports a module |
| If it breaks | The app stops, so it gets the most review | That one feature degrades; a test proves a crashing module can't stop the server |

Every caller degrades gracefully. If the mandi price service is down, the agent simply asks the farmer for his own price.

---

## ✨ Features & status

We are honest about what runs today and what is designed but not yet built.

| Area | Feature | Status |
| --- | --- | --- |
| **Voice agent** | Onboarding by voice: name, village, tehsil, district, CNIC, crops, wallet | ✅ Working |
| | Listing by voice with maund ↔ kg conversion and grade selection | ✅ Working |
| | Mandi price quote + suggested price; graceful fallback | ✅ Working |
| | Read-back confirmation before every save; nothing saved without "haan" | ✅ Working, tested |
| | Human handoff after two misunderstandings or on request | ✅ Working, tested |
| | Browser call simulator with Urdu speech in/out (`ur-PK`) | ✅ Working |
| | Local STT/LLM/TTS models; real phone number; WhatsApp voice notes | 🛠 Planned ([plan](apps/voice/MODELS.md)) |
| **Backend** | Service-token auth for the voice agent (constant-time compare) | ✅ |
| | CNIC encrypted at rest (AES-256-GCM) + HMAC lookup; never returned in plain text | ✅ Tested |
| | Catalogue browse with filters/sort, farmer shop page, crops & grades | ✅ (Anjum) |
| | AMIS mandi price import + price suggestion engine | ✅ (Anjum) |
| | Orders, escrow ledger, payouts, disputes, delivery booking | 🛠 Milestones M2–M3 |
| **Buyer app** | Browse live listings, farmer shop, personal/business modes | ✅ (Wilayat) |
| | English + Urdu with full right-to-left layout | ✅ (Wilayat) |
| | Basket UI | ✅ demo; checkout is M2 |
| **Ops panel** | Farmers, orders, delivery booking screens; mobile-friendly | ✅ UI (Wilayat); live data in M2 |

---

## 🧰 Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| Language | **TypeScript (strict)** everywhere | One language so all three of us can review each other's code |
| Backend | **Fastify 5**, **Zod 4**, **Prisma 7** | Fast, typed, validated at every boundary |
| Database | **PostgreSQL 16** | Money as integer paisa, weight as integer grams: no float rounding |
| Voice | Fastify service; browser `SpeechRecognition` / `speechSynthesis` now, local Whisper + LLM + TTS next | Runs on a laptop GPU (RTX 5060) during development |
| Buyer app | **Expo** (React Native + react-native-web) | One codebase for Android, iOS and web |
| Ops panel | **React + Vite** | Simple, fast, works on field agents' phones |
| Contract | **`packages/shared`** (Zod schemas) | The only coupling between apps; changes reviewed by both sides |
| Monorepo / CI | **pnpm workspaces**, **GitHub Actions** | Typecheck + tests on every pull request; `main` is protected |

---

## 📂 Repository structure

```
kisanbol/
├── apps/
│   ├── api/                 Backend (Fastify + Prisma)
│   │   ├── prisma/          Schema, migrations, seed
│   │   └── src/
│   │       ├── core/        🔒 auth, farmers + CNIC crypto, listings, agent endpoints
│   │       └── modules/     🧩 catalogue, crops, mandi (each a Fastify plugin)
│   ├── voice/               Voice agent: dialogue engine, API client, call simulator
│   ├── buyer/               Expo buyer app (Android / iOS / web)
│   └── ops/                 React ops panel + field-agent pages
├── packages/shared/         API contract: Zod schemas, enums, paisa/gram units, CNIC & phone rules
├── docs/
│   ├── PRD.md               Product requirements
│   ├── TECH_SPEC.md         Stack, data model, contracts, milestones
│   ├── WORKPLAN.md          Team split and git workflow
│   ├── team/                Per-member context and checklists
│   └── screenshots/
└── .github/                 CI workflow, CODEOWNERS
```

---

## 🚀 Run it locally

**Requirements:** Node 22+, pnpm 10 (`npm i -g pnpm@10`), PostgreSQL 16 (Docker/Podman via `pnpm db:up`, or a local install).

```bash
git clone https://github.com/hassandevelops/kisanbol.git && cd kisanbol
pnpm install                                   # also generates the Prisma client

pnpm db:up                                     # Postgres on localhost:5432 (or use your own)
cp apps/api/.env.example apps/api/.env         # generate keys as the comments describe
cp apps/voice/.env.example apps/voice/.env     # use the same SERVICE_TOKEN as the API

pnpm --filter @kisanbol/api exec prisma migrate deploy
pnpm --filter @kisanbol/api db:seed -- --demo  # 6 crops, 18 grades, demo farmers, listings, mandi rates

pnpm dev:api                                   # http://localhost:3000
pnpm dev:voice                                 # http://localhost:3100/simulator  ← talk to the agent
pnpm --filter @kisanbol/buyer web              # buyer app in the browser (or `android` with Expo Go)
pnpm --filter @kisanbol/ops dev                # ops panel
```

**Try a call:** open `http://localhost:3100/simulator` in Chrome, enter any Pakistani mobile number, press **Call**, and answer in Urdu by voice 🎤 or by typing. Use `0300-1110002` to call as an existing demo farmer and go straight to listing produce.

**On an Android phone over USB:** `adb reverse tcp:3000 tcp:3000` (and likewise for `3100` and `8081`), then open the same URLs in the phone's Chrome.

### Tests

```bash
pnpm typecheck   # all 5 packages, strict mode
pnpm test        # 61 tests: shared contract, core, voice dialogue, and all modules
```

What the tests cover:
- **Money & units:** maunds → grams, rupees → paisa, line totals with no float drift.
- **Identity:** phone numbers normalised to `+92…`; CNIC checked and masked.
- **Security:** CNIC encryption round-trip, tamper detection, and keyed hashing.
- **Resilience:** a crashing module cannot stop the core from booting.
- **Voice agent:** a full onboarding and listing conversation, nothing saved before confirmation, and human handoff.
- **Modules:** catalogue filters and sorting, crop seed validation, and AMIS HTML/CSV parsing.

---

## 🔐 Security & privacy

- **CNIC** is encrypted with AES-256-GCM. A keyed HMAC enforces uniqueness without storing the number in plain text, and APIs return only a masked form (`36302-*******-1`).
- **Phone and wallet numbers** are masked in every public response.
- **Voice agent endpoints** (`/internal/agent/*`) require a service token, compared in constant time. Public catalogue reads are read-only.
- **Audit trail:** every farmer and listing records the call it came from (`source_call_id`), for dispute resolution.
- **Secrets** live only in `.env` files, which git ignores. The demo CNICs in the seed are fictional.

---

## 🗺 Roadmap

```mermaid
timeline
    title KisanBol MVP: one district, ~50 farmers
    M0 Foundation : Monorepo & CI : Shared contract : Core/modules split : DB schema ✅
    M1 Walking skeleton : Voice onboarding & listing ✅ : Live catalogue in buyer app ✅ : Mandi prices ✅ : Local speech models
    M2 Orders end to end : Checkout & order state machine : Outbound order calls : Manual delivery booking
    M3 Money & WhatsApp : Wallet payments & escrow : Payouts & disputes : WhatsApp voice notes : Bykea API
    M4 Pilot : Real phone number : 5 farmers + 5 buyers complete orders
```

**Pilot gate:** we add districts only after farmers demonstrably earn more per kg than at the mandi, and buyers come back.

---

## 👥 Team

| | Role | Owns |
| --- | --- | --- |
| **Hassan** | Lead · core & voice agent | Voice agent, core backend (identity, CNIC security, listings), shared contract, integration, CI |
| **Anjum** | Backend modules | Catalogue, crops & grades, mandi price import & suggestion engine |
| **Wilayat** | Apps | Expo buyer app (English/Urdu RTL), ops panel & field-agent pages |

How we worked: each member owns a folder and a branch, `main` is protected (pull request + review + green CI), and the apps talk only through the shared contract. See [WORKPLAN.md](docs/WORKPLAN.md).

---

<div align="center">

**KisanBol** · *کسان بول* · Built in Pakistan, for Pakistan's farmers 🇵🇰

</div>
