# Site Plan: Shark Incidents

## Overview
- **Name:** Shark Incidents
- **Repo name:** au-sharks
- **Tagline:** Every recorded shark–human encounter in Australia since 1791 — mapped by place, species, activity and outcome.
- **Country:** AU

## Target Audience
Australian beachgoers, surfers, divers and spearfishers wanting realistic risk
context; journalists and researchers who need the numbers behind the headlines;
educators and the shark-curious. Mostly reaching for their phone after a news
story, bringing more fear than the data warrants.

## Value Proposition
A calm, authoritative, national record that replaces "shark attack" panic with
pattern: which sharks, which activities, which seasons and places actually feature
— and the reassuring, under-reported truth that most encounters are survived and
fatalities are rarer than they were. Nothing else presents ASID interactively.

## Data Sources
| Source | URL | What it provides | Update frequency | Auth required? |
|--------|-----|-------------------|-----------------|----------------|
| Australian Shark-Incident Database | https://github.com/cjabradshaw/AustralianSharkIncidentDatabase | Every incident 1791–2022 with coords, species, activity, outcome | ~Annual | No |
| ABS ASGS 2021 boundaries | (vendored au-states.geojson) | State/territory polygons | Static | No |

## Style Direction
**Tone:** calm, civic, science-led — informative, never sensational.
**Palette:** ocean — light background, deep teal accent, with a fixed semantic
outcome scale (fatal = deep red, injured = amber, uninjured = teal-green).
**UI density:** balanced.
**Theme:** light.
**Reference sites for tone:** government health/coast-safety portals; the ASID
data descriptor itself.

## Technical Architecture
- **Stack:** Vanilla TypeScript + Vite
- **Data strategy:** pipeline (annual cron, matching ASID's roughly annual public releases — the slowest proportional cadence)
- **Key libraries:** Leaflet (map). Everything else hand-rolled SVG.

## Layout
Fixed header (brand + incident search + About). Sticky nav tabs. Max-width 1600
content. Slide-in drawer for incident/state/species detail. Sticky footer.

## Pages/Views
Overview · Map · Over time · Species · Activities · Seasons · Explore · Insights.

## Visualization Strategy
1. **Map (Leaflet)** — every geolocated incident as an outcome-coloured dot;
   state choropleths for total / per-million / fatal-share. *Where.*
2. **Over time** — decade stacked columns by outcome + the falling fatality-rate
   line + per-year totals. *The signature story: more incidents, fewer deaths.*
3. **Species treemap + species × activity matrix** — which shark, how dangerous,
   doing what. *Composition + cross-reference.*
4. **Activities** — leaderboard table with outcome split, fatal-rate and
   provoked-share bars. *Risk by exposure.*
5. **Seasonality** — month stacked columns + time-of-day bars. *When.*
6. **Explorer** — full sortable/filterable table + click-to-filter decade
   histogram. *Everything.*
7. **Insights** — auto-detected findings.
Plus incident/state/species drill-down drawers (hash-linkable).

## Reconciliation
Two gates on independently recorded fields: ≥98% of geolocated incidents inside
Australia's bbox (catches lat/lng swaps and column shifts), and ≥90% agreement
between the recorded state and a coordinate→state classifier.
