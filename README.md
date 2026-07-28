# Shark Incidents

**Every recorded shark–human encounter in Australia since 1791 — mapped by place, species, activity and outcome.**

🔗 **Live:** [https://au-sharks.benrichardson.dev](https://au-sharks.benrichardson.dev)

## What is this?

Shark Incidents turns the **Australian Shark-Incident Database** (ASID) — the
national record of shark bites maintained by Taronga Conservation Society
Australia with Flinders University and the NSW Department of Primary Industries —
into an interactive explorer. It covers all 1,196 recorded incidents from 1791 to
2022, each with its location, the shark species, the victim's activity, whether
the bite was provoked, and the outcome.

It exists to replace fear with pattern. A single "shark attack" headline hides
the shape of the data: about four in five people with a known outcome survive, a
third of bites are provoked (during fishing, spearfishing or handling), and the
share of incidents that prove fatal has fallen from roughly one in three before
1940 to about one in ten today — even as recorded incidents rose to record highs.
Sharks did not change; rescue, first aid and trauma medicine did.

The site is built for swimmers, surfers, divers and the curious — and to support
shark conservation by showing how rare and how survivable these encounters
actually are.

## Who is this for?

Australian beachgoers and water-users wanting realistic context on risk;
journalists and researchers who need the numbers behind the headlines; educators;
and anyone who has ever wondered which sharks, which activities and which times of
year actually feature in the record.

## Data Sources

| Source | What it provides | Update frequency |
|--------|-------------------|-----------------|
| Australian Shark-Incident Database (ASID) | Every recorded shark–human incident 1791–2022: date, location, coordinates, species, activity, provoked/unprovoked, outcome, victim demographics | ~Annual |
| ABS ASGS 2021 | State and territory boundaries for the map | Static |

## Features

- **Interactive map** — every geolocated incident as a dot coloured by outcome, plus state choropleths for totals, per-capita rate and fatal share.
- **The falling fatality rate** — a timeline showing incidents rising while the share that prove fatal drops from ~1 in 3 to ~1 in 10.
- **Species profiles** — a squarified treemap, a species × activity cross-reference matrix, and per-species detail; the three species behind almost every death.
- **Activity risk** — fatal rate and provoked share for swimming, board-riding, snorkelling, spearfishing, diving and more.
- **Seasonality** — the sharp southern-summer peak and time-of-day breakdown.
- **Explorer** — search, filter and sort all 1,196 records, with a click-to-filter decade histogram and full per-incident detail.
- **Auto-detected insights** — the patterns the data surfaces on its own.
- **Glossary + About** — plain-language explanations of every term and honest caveats about the data's limits.

## Tech Stack

- **Runtime:** Vanilla TypeScript
- **Build:** Vite 6
- **Testing:** Vitest (parser + reconciliation gates, positional treemap layout, analytics, headless render)
- **Maps:** Leaflet (real ABS boundaries; never hand-authored geometry)
- **Hosting:** GitHub Pages (static, no backend)
- **Data:** GitHub Actions pipeline (annual), reconciled and committed as JSON

## Local Development

```bash
# Install dependencies
npm install

# Start dev server
npm run dev

# Run tests
npm test

# Production build
npm run build

# Preview production build
npm run preview
```

To rebuild the dataset from source:

```bash
cd pipeline && npm ci && cd ..
node pipeline/collect.mjs && node pipeline/aggregate.mjs
```

## How it works

An annual GitHub Actions pipeline fetches the live public ASID file, cleans and
validates every field, and writes `public/data/incidents.json` plus a headline
`meta.json`. Two reconciliation gates run on every build: at least 98% of
geolocated incidents must fall inside Australia's bounding box, and each
incident's recorded state must match its coordinates for at least 90% of records
— two independently recorded fields whose agreement proves the columns were read
correctly. The browser derives every view (map, timeline, species, activities,
seasonality, explorer, insights) from that single incident file.

## Data caveats

Shark incidents are rare and, across two centuries, mostly minor. Older decades
under-report non-fatal bites, so part of the long-run rise reflects better
record-keeping. Raw counts track where people swim, not where sharks are. Missing
fields (species, age, shark length) are shown as "—", never guessed. See the
in-app **About** panel for the full list.

## License

[GNU Affero General Public License v3.0 or later](./LICENSE), with an attribution
requirement added under section 7(b) — see [ADDITIONAL-TERMS.md](./ADDITIONAL-TERMS.md).

A separate commercial licence without the AGPL's source-disclosure obligations is
available on request: <hi@ben.gy>.

Third-party components keep their own licences — see [THIRD-PARTY-NOTICES.md](./THIRD-PARTY-NOTICES.md).
The ASID data is MIT-licensed and its attribution (Taronga · Flinders · NSW DPI;
Riley et al. 2022) is preserved in the site's About panel and footer; ABS
boundaries are CC BY 4.0.
