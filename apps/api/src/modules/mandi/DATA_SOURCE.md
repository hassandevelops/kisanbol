# Mandi price data source

## Chosen source: AMIS Punjab

[AMIS Punjab](http://www.amis.pk/) (Agriculture Marketing Information Service,
Government of the Punjab) publishes daily wholesale prices for fruit,
vegetables and grains in Punjab markets.

- **Per-commodity city page:** `http://www.amis.pk/ViewPrices.aspx?searchType=1&commodityId=<id>`
  Lists a commodity across cities (Lahore, Multan, Faisalabad, Gujranwala,
  Sargodha, Rawalpindi, Bahawalpur, …), with min / max / average price.
  Example ids: tomato `31`, onion `23`, potato fresh `21`, okra/Lady finger `30`,
  brinjal `32`, spinach `82` (verify before the first real import; ids are
  stable but not documented).
- **Daily market changes:** `http://www.amis.pk/daily market changes.aspx`
  One row per district/commodity for the latest day. ASP.NET postback page, so
  prefer the per-city pages or a CSV export.
- **Browse commodities:** `http://www.amis.pk/BrowsePrices.aspx?searchType=0`

### Units — read this before touching the parser

The pages say *"All Prices are in Rs/100Kg specified otherwise"*. That means:

```
price (Rs / 100 kg) == price (paisa / kg)
```

Rs 4,300 per 100 kg = Rs 43 per kg = 4,300 paisa per kg. The conversion lives in
`lib/units.ts` (`pricePer100KgRupeesToPaisaPerKg`) so a future source quoting
per maund only changes one function.

Rows quoted per dozen or per 100 pieces (banana, kinnow, musambi, oranges) are
**not** per-kg prices. The importer rejects any commodity the crop seed cannot
match, so they never enter `mandi_prices` as if they were per-kg.

### Freshness and cadence

- Rates are published once a day, in the morning; a job should import once after
  publish time (suggested 10:00 PKT) and retry twice on failure.
- A price is valid for the day it was published. The agent's endpoint returns
  the latest row on or before the requested date, and always includes `date`.
- Keep history: never update another day's row, only today's key
  `(crop, mandi, date)`.

### Attribution and usage

AMIS is a government information service. Attribute the source in ops screens
("Mandi price: AMIS Punjab, 12 Dec 2026") and keep request volume polite (one
request per commodity per day, with a contact user-agent). Ask AMIS/PITB for a
CSV or API feed before the pilot; this importer then switches from HTML to CSV
without code changes.

## Import

```bash
# CSV export (preferred): dates in the file are used per row
node apps/api/src/modules/mandi/import.ts --file rates.csv

# A city page: the table has no city or date, so both are required
node apps/api/src/modules/mandi/import.ts \
  --url "http://www.amis.pk/ViewPrices.aspx?searchType=1&commodityId=21" \
  --format html --district Multan --date 2026-12-12

# Write normalised JSONL, then load it with the API's Prisma client
node apps/api/src/modules/mandi/import.ts --file rates.csv --out /tmp/mandi.jsonl

# Save straight to Postgres once Hassan's Prisma client exists
KISANBOL_DB_MODULE=/abs/path/to/apps/api/src/db.ts \
  node apps/api/src/modules/mandi/import.ts --file rates.csv --apply
```

The importer is dry-run by default. Column names are matched
case/space/punctuation-insensitively (`Min Price (Rs/100Kg)` → `min_price`);
if AMIS changes headers, pass
`--column-map '{"minPrice":"Min Rate","maxPrice":"Max Rate","modalPrice":"Avg Rate"}'`.

## Fallback sources

- Provincial AMIS sites for Sindh/KP once the pilot expands.
- Pakistan Bureau of Statistics wholesale bulletins (monthly, too coarse alone).
- Our own field-agent price checks at collection points (mirror the same table
  with `source = 'field'` when that lands).

## Open questions for the team

1. Confirm the pilot district and therefore which AMIS city pages matter.
2. Ask AMIS/PITB for a machine-readable feed and permission to store history.
3. Decide the price suggestion uplift with real buyer data (currently 15%,
   rounded to Rs 5/kg, never below the mandi modal price).
