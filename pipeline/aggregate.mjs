// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Ben Richardson <hi@ben.gy>
/**
 * aggregate.mjs — turn the cached ASID file into public/data/*.json.
 *
 * Outputs:
 *   public/data/incidents.json    — one clean record per incident (map + explorer)
 *   public/data/meta.json         — headline stats, reconciliation, provenance
 *   public/data/boundaries.geojson — vendored ABS state/territory polygons
 *
 * All view aggregations are derived in the browser from incidents.json — it is
 * small (~1,200 records) and one source of truth beats duplicating rollups here.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseTsv, toIncidents, reconcile, countBy, STATES } from './parse.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = path.join(ROOT, 'pipeline', '.cache');
const OUT = path.join(ROOT, 'public', 'data');

const log = (m) => process.stdout.write(`[aggregate] ${m}\n`);

function fatalRate(incidents, lo, hi) {
  const sub = incidents.filter((it) => it.y != null && it.y >= lo && it.y <= hi && it.out !== 'unknown');
  if (!sub.length) return null;
  const f = sub.filter((it) => it.out === 'fatal').length;
  return { fatal: f, known: sub.length, pct: (f / sub.length) * 100 };
}

function main() {
  fs.mkdirSync(OUT, { recursive: true });

  const raw = parseTsv(fs.readFileSync(path.join(CACHE, 'injurydat.txt'), 'utf8'));
  log(`read ${raw.length} raw rows`);
  // Drop essentially-empty rows (no year, no location, no coordinates), then
  // re-index so `id` stays contiguous and hash links (#i=ID) are stable.
  const incidents = toIncidents(raw)
    .filter((it) => it.y != null || it.loc || it.lat != null)
    .map((it, id) => ({ ...it, id }));
  log(`kept ${incidents.length} non-empty incidents`);

  // ── Reconciliation gates (throws on failure) ──
  const recon = reconcile(incidents);
  log(
    `reconcile geocoded=${recon.geocoded} inBox=${recon.boxPct}% stateAgree=${recon.agreePct}% ` +
      `(comparable ${recon.comparable})`,
  );

  const years = incidents.map((it) => it.y).filter((y) => y != null);
  const dataFrom = Math.min(...years);
  const dataThrough = Math.max(...years);

  const byOut = countBy(incidents, (it) => it.out);
  const fatal = byOut.fatal || 0;
  const injured = byOut.injured || 0;
  const uninjured = byOut.uninjured || 0;
  const known = fatal + injured + uninjured;
  const provoked = incidents.filter((it) => it.prov === true).length;
  const unprovoked = incidents.filter((it) => it.prov === false).length;
  const male = incidents.filter((it) => it.sex === 'male').length;
  const female = incidents.filter((it) => it.sex === 'female').length;
  const ages = incidents.map((it) => it.age).filter((a) => a != null).sort((a, b) => a - b);
  const medianAge = ages.length ? ages[Math.floor(ages.length / 2)] : null;

  const byState = countBy(incidents.filter((it) => it.st), (it) => it.st);
  const bySpecies = countBy(incidents, (it) => it.sp);
  const byActivity = countBy(incidents, (it) => it.act);
  const byMonth = {};
  for (let m = 1; m <= 12; m++) byMonth[m] = 0;
  for (const it of incidents) if (it.m) byMonth[it.m]++;

  const topState = Object.entries(byState).sort((a, b) => b[1] - a[1])[0];
  const topSpecies = Object.entries(bySpecies).filter(([k]) => k !== 'unidentified').sort((a, b) => b[1] - a[1])[0];
  const peakMonth = Object.entries(byMonth).sort((a, b) => b[1] - a[1])[0];

  const early = fatalRate(incidents, 1791, 1939);
  const recent = fatalRate(incidents, 2000, dataThrough);

  const meta = {
    dataFrom,
    dataThrough,
    spanYears: dataThrough - dataFrom + 1,
    sourceVersion: 'ASID public version (Riley et al. 2022, Scientific Data 9:378)',
    national: {
      total: incidents.length,
      fatal,
      injured,
      uninjured,
      unknownOutcome: byOut.unknown || 0,
      known,
      fatalPct: known ? (fatal / known) * 100 : 0,
      survivePct: known ? ((injured + uninjured) / known) * 100 : 0,
      provoked,
      unprovoked,
      provokedPct: provoked + unprovoked ? (provoked / (provoked + unprovoked)) * 100 : 0,
      geocoded: recon.geocoded,
      states: Object.keys(byState).length,
      species: Object.keys(bySpecies).filter((k) => k !== 'unidentified').length,
      male,
      female,
      malePct: male + female ? (male / (male + female)) * 100 : 0,
      medianAge,
      topState: topState ? { st: topState[0], n: topState[1] } : null,
      topSpecies: topSpecies ? { sp: topSpecies[0], n: topSpecies[1] } : null,
      peakMonth: peakMonth ? { m: Number(peakMonth[0]), n: peakMonth[1] } : null,
      fatalRateEarly: early ? Number(early.pct.toFixed(1)) : null,
      fatalRateRecent: recent ? Number(recent.pct.toFixed(1)) : null,
    },
    reconciliation: recon,
    sources: {
      asid: 'https://github.com/cjabradshaw/AustralianSharkIncidentDatabase',
      taronga: 'https://taronga.org.au/conservation-and-science/australian-shark-incident-database',
      paper: 'https://doi.org/10.1038/s41597-022-01453-9',
      boundaries: 'https://www.abs.gov.au/statistics/standards/australian-statistical-geography-standard-asgs-edition-3',
    },
  };

  fs.writeFileSync(path.join(OUT, 'incidents.json'), JSON.stringify(incidents));
  fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify(meta));

  // Vendored ABS state boundaries → boundaries.geojson (keep {code,name} props).
  const geo = JSON.parse(fs.readFileSync(path.join(ROOT, 'pipeline', 'au-states.geojson'), 'utf8'));
  fs.writeFileSync(path.join(OUT, 'boundaries.geojson'), JSON.stringify(geo));

  log(`wrote incidents.json (${incidents.length}), meta.json, boundaries.geojson (${geo.features.length} polygons)`);
  log(
    `HEADLINE: ${incidents.length} incidents ${dataFrom}–${dataThrough} · ${meta.national.fatalPct.toFixed(1)}% fatal · ` +
      `fatal rate ${meta.national.fatalRateEarly}%→${meta.national.fatalRateRecent}% · provoked ${meta.national.provokedPct.toFixed(0)}%`,
  );

  // Sanity: STATES referenced so a lint of the import stays honest.
  if (STATES.length !== 8) throw new Error('Expected 8 states/territories.');
}

main();
