# KisanBol PRD: voice-first farm-to-buyer marketplace (Pakistan)

Dec 12, 2026 · Team: Hassan, Anjum, Wilayat

> **Build decisions that change this PRD** are in [TECH_SPEC.md](TECH_SPEC.md) §1. In short: the field-agent app is a set of mobile web pages inside the ops panel, not a separate Android app. Farmer payouts start as ops-confirmed manual wallet transfers until JazzCash/Easypaisa disbursement APIs are signed. Development uses a browser call simulator before real telephony. Where this PRD and the tech spec disagree, the tech spec wins.

## Overview

We are building a marketplace where Pakistani farmers sell directly to households, restaurants and grocery stores, and the farmer never has to use an app. The farmer only talks: he calls a number or sends a WhatsApp voice note in his own language, and an AI voice agent sets up his shop, lists his produce, confirms his orders and tells him when he has been paid.

Buyers use a normal mobile app. They see the farmers near them, their produce and prices, and they order. Delivery goes through ride-hailing and courier partners (inDrive, Yango, Bykea), so we don't run our own fleet.

Product name: **KisanBol** ("the farmer speaks"). This document also says "the platform."

## Problem

Farmers get a small share of what the end buyer pays. Commission agents (arhtis) and wholesalers between the farm and the city keep most of the margin.

Apps that connect farmers to buyers already exist, but few farmers use them. Many farmers in rural areas can't read well or use smartphone apps confidently. Any product that needs the farmer to type, browse menus or upload photos loses most of them.

### What the middleman actually provides

The arhti does real work, not only taking margin. A farmer will go back to him unless the platform replaces these functions:

| Function the arhti provides | How the platform must replace it |
| --- | --- |
| Transport from village to city | Delivery partners plus collection points (see Delivery) |
| Cash on the day of sale | Fast mobile-wallet payout after delivery |
| Credit and advances before harvest | Out of MVP; later through microfinance partners |
| Combining small lots from many farmers | Collection points that pool produce by village |
| Grading and sorting | Simple grade definitions, buyer ratings, photos taken by field agents |
| Market price knowledge | Agent tells the farmer today's mandi price and suggests a price |

## Goals, non-goals and success metrics

The MVP has to show one thing: farmers will sell through a voice agent, and buyers will reorder.

### Goals

1. A farmer can go from first call to a live shop with no screen and no human help.
2. Farmers earn more per kg than they do selling to the arhti.
3. Buyers pay about what they pay today, or less, for fresher produce.
4. Orders are delivered reliably through partner couriers.

### Non-goals for the MVP

- A farmer-facing app or dashboard
- Our own delivery fleet or warehouses
- Credit, loans or crop insurance
- Exports or long-distance intercity trade
- Inputs (seed, fertilizer) sold to farmers

### Success metrics

Targets are placeholders to set once the pilot region is chosen.

| Metric | Definition | Pilot target |
| --- | --- | --- |
| Voice onboarding completion | Callers who end with a live shop | TBD (e.g. 70%) |
| Farmer price uplift | Platform price per kg vs local mandi price | TBD (e.g. +20%) |
| Active farmers | Farmers with an order in the last 30 days | TBD |
| Order fill rate | Accepted orders delivered complete | TBD (e.g. 90%) |
| Buyer repeat rate | Buyers who order again within 30 days | TBD |
| Payout time | Delivery to money in farmer's wallet | Under 24 hours |
| Agent call success | Calls finished without a human taking over | TBD |

## Users

The platform has four kinds of user. The farmer is the only one who never sees a screen.

| User | Who they are | What they need | Typical order |
| --- | --- | --- | --- |
| Farmer | Small or mid-size grower, often low literacy, basic or feature phone, speaks Punjabi, Saraiki, Sindhi, Pashto or Urdu | Fair price, cash quickly, no paperwork, someone who speaks his language | Sells 50 kg to a few tonnes per harvest |
| Household buyer | Urban family ordering fresh produce | Fresh, fairly priced, delivered to the door, small quantities | 2–15 kg, weekly |
| Restaurant | Dhaba, restaurant or caterer | Steady supply, consistent quality, scheduled delivery, invoices | 20–200 kg, several times a week |
| Grocery store | Kiryana shop, fruit and vegetable seller, small supermarket | Bulk at below-mandi prices, reliable early-morning delivery, credit terms later | 50–500 kg, daily or several times a week |

### Field agent (internal)

A local person paid by the platform, one per cluster of villages. They introduce farmers to the number and help with the first call. They take product photos, check quality at the collection point and settle disputes. Voice removes the app barrier, but it doesn't build trust. Field agents do that.

## Farmer experience: the voice agent

Everything a farmer does on the platform happens by voice, through either a phone call or a WhatsApp voice note. His phone number is his account.

### Channels

| Channel | Used for | Why |
| --- | --- | --- |
| Inbound phone call (one short number, free to call) | Onboarding, listing produce, asking about orders and payments | Works on any phone, no internet needed |
| Outbound call from the agent | New order to accept, pickup reminder, payment confirmation | The farmer doesn't have to remember to check |
| WhatsApp voice notes | Same tasks as a call, at the farmer's own pace; a son or nephew can send photos | Many rural families have one smartphone with WhatsApp |
| SMS (read aloud if needed) | Short receipts: order number, amount paid | A written record for the farmer and his family |

### Flow 1: Onboarding (first call)

Target: under 5 minutes, done once.

1. The agent greets him and asks which language he prefers: Urdu, Punjabi, Saraiki, Sindhi or Pashto.
2. It explains in two sentences what the platform does, and that the call is recorded to build his shop. He agrees out loud.
3. It collects:
   - Name
   - Village, tehsil and district (the agent repeats them back to confirm)
   - CNIC number, spoken digit by digit and read back
   - Crops he grows and roughly how much land
   - Mobile wallet for payouts (JazzCash or Easypaisa number, which may be his own phone number)
4. The agent reads back a summary and he confirms or corrects it.
5. His shop is created with the status "pending verification" until a field agent or a CNIC check confirms him.
6. He gets an SMS with his farmer ID and the platform number.

### Flow 2: Listing produce

1. The farmer calls: "I have tomatoes ready."
2. The agent asks for:
   - Quantity in kg or maunds (it converts: 1 maund = 40 kg)
   - Grade or quality, in plain terms (for example "big and red" or "mixed sizes")
   - Date ready, and how long it will be available
   - Price
3. On price, the agent tells him today's price at the nearest mandi and suggests a platform price. He can accept or name his own.
4. The agent reads back the listing and he confirms it. The listing goes live in the buyer app.
5. Photos are optional at first. A family member can send them on WhatsApp, or a field agent takes them at the collection point.

### Flow 3: Order acceptance

1. A buyer orders. The agent calls the farmer: "A restaurant in Multan wants 80 kg of tomatoes at Rs X per kg, total Rs Y, pickup tomorrow morning. Do you accept?"
2. He says yes or no, or presses 1 or 2.
3. If he doesn't answer, the agent calls again after a set time. After that the order goes to the next farmer with the same produce.
4. On yes, he hears when the courier will come or which collection point to bring the produce to.

### Flow 4: Pickup and delivery updates

- The day before: a reminder call with the pickup time.
- At pickup: the courier or collection point confirms the weight in its app. The agent tells the farmer the confirmed weight and amount.
- After delivery: a short call saying the buyer received the order.

### Flow 5: Payment

- When the buyer confirms delivery, or a fixed time after it if they don't dispute, the payout goes to his wallet.
- The agent calls: "Rs Y has been sent to your JazzCash." An SMS receipt follows.
- He can call any time and ask "Where is my money?" The agent reads his last payouts and pending amounts.

### Agent requirements

- **Language:** speech recognition and speech output in Urdu and at least one regional language for the pilot, including mixed speech (Punjabi with Urdu and English words).
- **Confirmation:** every number (quantity, price, CNIC, wallet) is read back before saving.
- **Keypad fallback:** yes/no and number answers also work with the keypad, for noisy fields or poor lines.
- **Human handoff:** if the agent fails twice, or the farmer asks for a person, the call goes to a support staffer who speaks his language.
- **Recording and consent:** calls are recorded with spoken consent, for disputes and to improve the agent.
- **Short calls:** no menus to listen to. The farmer says what he wants and the agent works out the intent.
- **Memory:** the agent knows his crops, last listing and pending orders, so he never repeats himself.

## Buyer app

One app (Android first, iOS next) with two modes: Personal for households, and Business for restaurants and grocery stores. Business mode adds bulk ordering, schedules and invoices.

### Features for all buyers

- **Browse:** produce available near me, filterable by category, distance, price and ready date.
- **Farmer shop page:** name, village, crops, photos, rating, number of orders completed, a "verified" badge. Optionally, a short recorded voice intro from the farmer.
- **Price transparency:** shows the platform price next to the typical market price, and how much of the price goes to the farmer.
- **Order:** choose quantity, delivery slot and address. Sees the produce price and delivery fee before paying.
- **Pay:** JazzCash, Easypaisa, debit/credit card, or cash on delivery for households.
- **Track:** order accepted, picked up, on the way, delivered, with courier tracking from the delivery partner.
- **Rate and report:** rate the produce and the farmer, and report a problem with a photo.
- **Language:** Urdu and English.

### Business mode (restaurants and grocery stores)

- Business sign-up with business name, address and NTN (optional)
- Bulk orders across several farmers in one basket
- Recurring orders (for example, 50 kg onions every Monday and Thursday)
- Early-morning delivery slots
- Invoices and monthly statements
- Request a quote for large or unusual orders
- Later: payment terms (7 or 15 days) for verified businesses

### Household mode

- Small quantities, with a minimum order value to keep delivery fees sensible
- "Mixed box" orders from several farmers near the same collection point
- Saved addresses and reorder in one tap

## Delivery and logistics

Delivery runs on partner couriers, and their weak spot is the first mile. They are strong inside big cities. Getting produce from a village to the city is the hard part, so the plan puts collection points between the two.

&#91;embedded content: delivery routes · farm to buyer\]

Route B is the default. The collection point is where small lots are pooled and weight and grade are checked before the produce leaves the village.

### Partners in Pakistan today

| Partner | What it offers in Pakistan | Integration status |
| --- | --- | --- |
| [inDrive](https://indrive.com/delivery) | Courier and freight booking where the sender offers a fare and couriers accept or counter. A [Business Mode for SMEs](https://www.phoneworld.com.pk/indrive-delivery-launches-business-mode-with-enhanced-package-coverage/) exists. | No public delivery API found. Needs a business partnership. |
| [Yango Delivery](https://propakistani.pk/2025/10/08/yango-delivery-expands-portfolio-in-pakistan-adds-car-courier-service-to-app/) | Bike, rickshaw, car courier and cargo options. [Launched in Karachi, Lahore and Islamabad](https://propakistani.pk/2024/08/24/yango-launches-delivery-service-in-pakistans-three-largest-cities/) in 2024. | No public Pakistan API found. Needs a business partnership. |
| [Bykea](https://docs.google.com/document/d/1fM8zXZ1pWxHyRCtyG3aOjcjoEFdcFSJUYvpMjO2-Jdc/export?format=pdf) | Bike delivery and cash collection. [Parcels up to 10 kg](https://mai.wordpress.org/plugins/?p=127473), in Karachi, Lahore, Rawalpindi and Islamabad. | Has an open API (v2) for posting delivery jobs. |
| Local transporters (Suzuki pickups, loaders) | Bulk loads from village to city | Booked by the ops team or the field agent |

### Three delivery routes

| Route | When it's used | How it works |
| --- | --- | --- |
| A. Peri-urban direct | Farm within about 30 km of the buyer, small order | Courier (bike, rickshaw or car) picks up at the farm and drops at the buyer |
| B. Collection point | Most orders: farm far from the city, or small lots | Farmer brings produce to a village or town collection point. Pooled loads go to a city hub by pickup or freight. City couriers deliver from the hub. |
| C. Bulk freight | Large B2B order (hundreds of kg) | Freight or cargo vehicle picks up from the farm or collection point and drives straight to the restaurant or store |

### Requirements

- **One delivery interface:** the backend books, tracks and cancels through a single delivery-provider layer. Each partner plugs in behind it. Bykea can go first because its API is open. inDrive and Yango follow once partnerships are signed.
- **Manual fallback:** until APIs are available, the ops team books in partner business apps and enters tracking in our admin panel.
- **Choosing a provider:** the system picks the route and partner from weight, distance and time slot, and shows the buyer the delivery fee before payment.
- **Weight check:** weight is confirmed at pickup or at the collection point. The payout uses the confirmed weight.
- **Perishables:** max time from pickup to delivery per produce type. Early-morning slots for restaurants and shops.
- **Who pays:** the buyer pays delivery. The farmer pays nothing for transport, unlike with the arhti.

## Payments, pricing and trust

The buyer pays the platform, and the platform pays the farmer after delivery. Holding the money in between protects both sides.

### Money flow

1. Buyer pays at checkout (wallet or card), or the courier collects cash on delivery.
2. The platform holds the money until delivery is confirmed.
3. After confirmation, or a fixed time with no dispute, the farmer's share goes to his JazzCash or Easypaisa wallet.
4. The delivery fee goes to the courier partner. The platform keeps its fee.

### Revenue model (to decide)

- **Buyer service fee:** a percentage added at checkout. The farmer sees his full price, which keeps the promise simple.
- **Business subscription:** restaurants and stores pay monthly for scheduling, invoices and credit terms.
- **Delivery margin:** a small markup on partner delivery fees.

The farmer should never pay a commission in the MVP. "You get the full price you agreed" is the message the voice agent can say in one sentence.

### Pricing

- The farmer sets the price. The agent suggests one based on today's wholesale price at the nearest mandi, from a government market-price source (for example, Punjab's agricultural market information service) or our own collected data.
- The buyer app shows the platform price next to typical retail, so the saving is visible.
- Business buyers can request a quote. The agent passes it to the farmer, who accepts or counters by voice.

### Quality and trust

- **Grades:** two or three simple grades per crop, described in words a farmer uses. The agent maps what he says to a grade.
- **Checks:** at collection points, a field agent checks weight and quality and takes photos before dispatch.
- **Ratings:** buyers rate each order. Farmers with low ratings get a call from a field agent, not an automatic ban.
- **Disputes:** buyer reports with a photo within a set window. Outcomes: full or partial refund, or redelivery. The farmer hears the result by voice, with the reason.
- **Verification:** CNIC check and a field-agent visit give the "verified farmer" badge.
- **Buyer protection:** buyers aren't charged for orders the farmer rejects or that don't arrive.

## System architecture

The voice agent and the buyer app are two front doors to one backend. The agent writes to the same listings and orders the buyer app reads.

&#91;embedded content: system architecture · two front doors, one backend\]

A farmer's call and a buyer's tap end up as the same listings and orders. Delivery, payments and the ops team all work from that one record.

### Components

| Component | What it does | Notes |
| --- | --- | --- |
| Telephony | Short number for inbound calls; outbound calls to farmers | Local telecom or cloud telephony provider with Pakistani numbers |
| WhatsApp channel | Receives voice notes and photos; sends voice replies | WhatsApp Business Platform |
| Speech-to-text | Turns farmer speech into text | Must handle Urdu, Punjabi and Saraiki with mixed words. Benchmark vendors on real recorded farmer calls before choosing. |
| Dialogue agent (LLM) | Understands intent, asks questions, fills fields, calls backend tools | Tools: create profile, create listing, accept order, get payouts, get mandi price |
| Text-to-speech | Speaks replies in the farmer's language | Natural, slow, clear voice |
| Core backend | Farmers, listings, orders, matching, pricing, ratings, disputes | Single source of truth for both apps |
| Delivery layer | One interface over Bykea, inDrive, Yango and manual bookings | Quotes, booking, tracking, cancel |
| Payments | Buyer checkout; farmer wallet payouts; held funds | Payment gateway plus JazzCash and Easypaisa business accounts |
| Buyer app | Household and business ordering | Android first |
| Ops panel | Support, manual delivery booking, disputes, human call handoff | Web |
| Field agent app | Verify farmers, take photos, record weight and grade at collection points | Simple Android app for staff, not farmers |

### Non-functional requirements

- **Voice response time:** the agent starts answering within about 1.5 seconds, or callers hang up.
- **Low bandwidth:** calls work on 2G voice. WhatsApp voice notes are handled even when they arrive late.
- **Reliability:** an order is never lost if a call drops mid-way. The agent picks up where it stopped on the next call.
- **Privacy:** recordings and CNIC numbers are encrypted and kept only as long as needed. Follow Pakistani data and telecom rules.
- **Audit:** every value the agent saves links to the call recording it came from, for disputes.
- **Cost:** track cost per call minute and per order from the first day. Voice AI cost must fit inside the platform fee.

## MVP scope and roadmap

The MVP is one district, one regional language plus Urdu, a few crops, and about 50 farmers. It proves the voice loop end to end before anything scales.

### In the MVP

- Voice onboarding, listing, order acceptance and payout notices, by phone call
- WhatsApp voice notes for the same tasks
- Buyer app (Android) with household and business modes, basic ordering, wallet and COD payment
- 5–10 vegetables and fruits that are common in the pilot district
- One or two collection points, plus manual delivery booking. Bykea API for small city orders.
- Ops panel for support, disputes and human handoff
- Field agents (2–3) for onboarding and quality checks

### Later

- inDrive and Yango API integrations once partnerships are signed
- Recurring orders, invoices and payment terms for businesses
- More languages and districts
- Pre-harvest orders (buyers reserve a crop before it's picked)
- Advances and credit through microfinance partners, using sales history

### Roadmap

&#91;embedded content: roadmap · 4 phases, 3 gates\]

The gates matter more than the dates. Add districts only after the pilot shows farmers earn more and buyers come back.

## Risks and open questions

The biggest risk is first-mile delivery cost, not the app or the voice agent. If moving produce from village to city costs more than the arhti's margin, the farmer gains nothing.

### Risks

| Risk | Why it matters | Mitigation |
| --- | --- | --- |
| First-mile cost too high | Eats the farmer's price gain | Collection points, pooled loads, start near the city |
| Speech recognition fails on regional speech | Calls fail, farmers give up | Pilot one language; record and fine-tune on real calls; keypad fallback; human handoff |
| Arhti pushback | Farmers may owe the arhti money or fear losing him | Start with farmers who sell surplus; don't ask them to drop the arhti at once |
| Produce spoils in transit | Refunds, lost trust | Time limits per crop; early-morning slots; collection-point checks |
| Delivery partners won't integrate | Manual booking doesn't scale | Bykea API first; ops team books manually; negotiate partnerships early |
| Too few buyers for farmer supply | Farmers list and nothing sells | Sign restaurants and stores before onboarding many farmers |
| Voice AI cost per order | Margin disappears | Short calls, outbound only when needed, track cost per order |
| Payment fraud or disputes | Losses, trust | Held funds, weight checks, recorded calls as evidence |

### Open questions

- [ ] Which district and which regional language for the pilot?
- [ ] Which crops first?
- [x] Product name and brand: KisanBol (brand/logo still open)
- [ ] Revenue model: buyer fee, business subscription, delivery margin, or a mix?
- [ ] Who runs collection points: our staff, a local shop owner, or a farmer cooperative?
- [ ] Should a farmer be able to list through a trusted family member's phone?
- [ ] Contacts at inDrive, Yango and Bykea for business partnerships
- [ ] Which speech-to-text and voice vendors to test, and on what recorded data?
- [ ] Minimum order sizes for households and businesses
- [ ] Legal: registration, food safety rules, data rules for call recordings and CNIC

## Sources

- [inDrive Delivery](https://indrive.com/delivery)
- [inDrive.Delivery launches Business Mode in Pakistan (PhoneWorld)](https://www.phoneworld.com.pk/indrive-delivery-launches-business-mode-with-enhanced-package-coverage/)
- [Yango launches delivery in Pakistan's three largest cities (ProPakistani, 2024)](https://propakistani.pk/2024/08/24/yango-launches-delivery-service-in-pakistans-three-largest-cities/)
- [Yango Delivery adds car courier service (ProPakistani, 2025)](https://propakistani.pk/2025/10/08/yango-delivery-expands-portfolio-in-pakistan-adds-car-courier-service-to-app/)
- [Bykea Open API v2 documentation](https://docs.google.com/document/d/1fM8zXZ1pWxHyRCtyG3aOjcjoEFdcFSJUYvpMjO2-Jdc/export?format=pdf)
- [Bykea Instant Delivery plugin: cities and 10 kg limit](https://mai.wordpress.org/plugins/?p=127473)
