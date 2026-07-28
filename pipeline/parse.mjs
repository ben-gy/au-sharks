// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Ben Richardson <hi@ben.gy>
/**
 * parse.mjs — dependency-free reader + canonicalisers for the Australian
 * Shark-Incident Database (ASID) `injurydat.txt` (tab-delimited).
 *
 * Nothing here imports a package, so tests/parse.test.ts can exercise every
 * function without a build step. aggregate.mjs is the only caller that touches
 * the filesystem.
 */

/** Split a tab-delimited file (with a header row) into an array of row objects. */
export function parseTsv(text) {
  // Strip a BOM and normalise newlines. ASID is plain TSV — no quoted fields.
  const clean = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const lines = clean.split('\n').filter((l) => l.length > 0);
  if (lines.length === 0) return [];
  const header = lines[0].split('\t').map((h) => h.trim());
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = lines[i].split('\t');
    const rec = {};
    for (let c = 0; c < header.length; c++) rec[header[c]] = (cells[c] ?? '').trim();
    rows.push(rec);
  }
  return rows;
}

export const STATES = ['NSW', 'QLD', 'WA', 'SA', 'VIC', 'TAS', 'NT', 'ACT'];
export const OUTCOMES = ['fatal', 'injured', 'uninjured', 'unknown'];

/** Injury outcome → one of fatal | injured | uninjured | unknown. */
export function canonOutcome(v) {
  const s = String(v || '').trim().toLowerCase();
  if (s === 'fatal') return 'fatal';
  if (s === 'injured') return 'injured';
  if (s === 'uninjured') return 'uninjured';
  return 'unknown';
}

/** State/territory abbreviation, upper-cased and validated. */
export function canonState(v) {
  const s = String(v || '').trim().toUpperCase();
  return STATES.includes(s) ? s : null;
}

// Species: common name → { key, label, sci, group }. `group` marks the three
// species responsible for nearly all fatalities. Reference facts, not geometry.
const SPECIES_TABLE = [
  ['white shark', 'white', 'White shark', 'Carcharodon carcharias', 'big3'],
  ['tiger shark', 'tiger', 'Tiger shark', 'Galeocerdo cuvier', 'big3'],
  ['bull shark', 'bull', 'Bull shark', 'Carcharhinus leucas', 'big3'],
  ['wobbegong', 'wobbegong', 'Wobbegong', 'Orectolobus spp.', 'other'],
  ['whaler shark', 'whaler', 'Whaler shark', 'Carcharhinus spp.', 'other'],
  ['bronze whaler shark', 'bronze-whaler', 'Bronze whaler', 'Carcharhinus brachyurus', 'other'],
  ['dusky shark', 'dusky', 'Dusky shark', 'Carcharhinus obscurus', 'other'],
  ['grey nurse shark', 'grey-nurse', 'Grey nurse shark', 'Carcharias taurus', 'other'],
  ['grey reef shark', 'grey-reef', 'Grey reef shark', 'Carcharhinus amblyrhynchos', 'other'],
  ['whitetip reef shark', 'whitetip-reef', 'Whitetip reef shark', 'Triaenodon obesus', 'other'],
  ['hammerhead shark', 'hammerhead', 'Hammerhead', 'Sphyrna spp.', 'other'],
  ['mako shark', 'mako', 'Mako shark', 'Isurus oxyrinchus', 'other'],
  ['sevengill shark', 'sevengill', 'Sevengill shark', 'Notorynchus cepedianus', 'other'],
  ['port jackson shark', 'port-jackson', 'Port Jackson shark', 'Heterodontus portusjacksoni', 'other'],
];
const SPECIES_BY_NAME = new Map(SPECIES_TABLE.map((r) => [r[0], { key: r[1], label: r[2], sci: r[3], group: r[4] }]));
export const SPECIES_META = (() => {
  const m = {};
  for (const [, key, label, sci, group] of SPECIES_TABLE) m[key] = { label, sci, group };
  m.unidentified = { label: 'Unidentified / other', sci: '', group: 'other' };
  return m;
})();

export function canonSpecies(v) {
  const s = String(v || '').trim().toLowerCase();
  if (!s) return 'unidentified';
  const hit = SPECIES_BY_NAME.get(s);
  if (hit) return hit.key;
  // fall back to substring for compound labels ("white shark, juvenile")
  for (const [name, meta] of SPECIES_BY_NAME) if (s.includes(name.replace(' shark', ''))) return meta.key;
  return 'unidentified';
}

// Activity canonicalisation. Note the source codes board-riding (surfing,
// bodyboarding) as "boarding", and "other: standing in water" as wading.
const ACTIVITY_TABLE = [
  ['swimming', 'swimming', 'Swimming'],
  ['boarding', 'board-riding', 'Board-riding'],
  ['surfing', 'board-riding', 'Board-riding'],
  ['snorkelling', 'snorkelling', 'Snorkelling'],
  ['spearfishing', 'spearfishing', 'Spearfishing'],
  ['diving', 'diving', 'Diving'],
  ['scuba diving', 'diving', 'Diving'],
  ['fishing', 'fishing', 'Fishing'],
  ['unmotorised boating', 'boating', 'Boating'],
  ['motorised boating', 'boating', 'Boating'],
  ['other: standing in water', 'wading', 'Wading / standing'],
];
const ACTIVITY_BY_NAME = new Map(ACTIVITY_TABLE.map((r) => [r[0], { key: r[1], label: r[2] }]));
export const ACTIVITY_META = {
  swimming: 'Swimming',
  'board-riding': 'Board-riding',
  snorkelling: 'Snorkelling',
  spearfishing: 'Spearfishing',
  diving: 'Diving',
  fishing: 'Fishing',
  boating: 'Boating',
  wading: 'Wading / standing',
  other: 'Other / unknown',
};
export function canonActivity(v) {
  const s = String(v || '').trim().toLowerCase();
  if (!s) return 'other';
  const hit = ACTIVITY_BY_NAME.get(s);
  if (hit) return hit.key;
  if (s.startsWith('other')) return 'other';
  return 'other';
}

/** unprovoked → false, provoked → true, blank/unknown → null. */
export function canonProvoked(v) {
  const s = String(v || '').trim().toLowerCase();
  if (s === 'provoked') return true;
  if (s === 'unprovoked') return false;
  return null;
}

export function canonSex(v) {
  const s = String(v || '').trim().toLowerCase();
  if (s === 'male') return 'male';
  if (s === 'female') return 'female';
  return 'unknown';
}

export function intOrNull(v, lo = -Infinity, hi = Infinity) {
  const s = String(v || '').trim();
  if (!/^-?\d+$/.test(s)) return null;
  const n = parseInt(s, 10);
  return n >= lo && n <= hi ? n : null;
}

export function floatOrNull(v, lo = -Infinity, hi = Infinity) {
  const s = String(v || '').trim();
  if (!/^-?\d*\.?\d+$/.test(s)) return null;
  const n = parseFloat(s);
  return Number.isFinite(n) && n >= lo && n <= hi ? n : null;
}

/** "HH:MM" style time → minutes-of-day, else null. Handles "1430", "14:30". */
export function timeToMinutes(v) {
  const s = String(v || '').trim();
  let m = s.match(/^(\d{1,2}):(\d{2})$/);
  if (m) {
    const h = +m[1];
    const mi = +m[2];
    if (h < 24 && mi < 60) return h * 60 + mi;
  }
  m = s.match(/^(\d{3,4})$/);
  if (m) {
    const n = +m[1];
    const h = Math.floor(n / 100);
    const mi = n % 100;
    if (h < 24 && mi < 60) return h * 60 + mi;
  }
  return null;
}

/** minutes-of-day → dawn | day | dusk | night bucket (rough, no timezone). */
export function periodOfDay(mins) {
  if (mins == null) return null;
  if (mins >= 300 && mins < 420) return 'dawn'; // 05:00–07:00
  if (mins >= 420 && mins < 1020) return 'day'; // 07:00–17:00
  if (mins >= 1020 && mins < 1200) return 'dusk'; // 17:00–20:00
  return 'night';
}

/**
 * Coarse coordinate → state classifier, used ONLY for the reconciliation gate:
 * the published State column and the recorded coordinates are independent, so
 * their agreement proves the parser aligned columns correctly. Near-border and
 * offshore incidents legitimately disagree, hence the tolerance in the gate.
 */
export function coordState(lat, lng) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lng < 129) return 'WA';
  if (lng < 138) return lat > -26 ? 'NT' : 'SA';
  if (lng < 141) return lat < -26 ? 'SA' : 'QLD';
  // east of the SA/NSW/VIC longitude
  if (lat < -39) return 'TAS';
  if (lat > -28.2) return 'QLD';
  if (lat < -37.4 && lng < 150) return 'VIC';
  return 'NSW';
}

export const AU_BBOX = { latMin: -45, latMax: -9, lngMin: 110, lngMax: 156 };
export function inAustralia(lat, lng) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= AU_BBOX.latMin &&
    lat <= AU_BBOX.latMax &&
    lng >= AU_BBOX.lngMin &&
    lng <= AU_BBOX.lngMax
  );
}

/**
 * Turn raw ASID rows into clean incident records. Deterministic id from index.
 * Every field is validated; out-of-vocabulary values collapse to unknown/null
 * rather than throwing, so a couple of column-shifted source rows can't crash
 * the build — the reconciliation gates below catch systematic shifts.
 */
export function toIncidents(rows) {
  return rows.map((r, i) => {
    const lat = floatOrNull(r['Latitude'], -60, 0);
    const lng = floatOrNull(r['Longitude'], 100, 170);
    const mins = timeToMinutes(r['Time.of.incident']);
    return {
      id: i,
      y: intOrNull(r['Incident.year'], 1700, 2100),
      m: intOrNull(r['Incident.month'], 1, 12),
      d: intOrNull(r['Incident.day'], 1, 31),
      out: canonOutcome(r['Victim.injury']),
      st: canonState(r['State']),
      loc: String(r['Location'] || '').trim(),
      lat,
      lng,
      sp: canonSpecies(r['Shark.common.name']),
      len: floatOrNull(r['Shark.length.m'], 0, 12),
      prov: canonProvoked(r['Provoked.unprovoked']),
      act: canonActivity(r['Victim.activity']),
      injloc: String(r['Injury.location'] || '').trim().toLowerCase(),
      sev: String(r['Injury.severity'] || '').trim().toLowerCase(),
      sex: canonSex(r['Victim.gender']),
      age: intOrNull(r['Victim.age'], 0, 110),
      time: mins,
      pod: periodOfDay(mins),
    };
  });
}

/** Count helper: group incidents by a key function into a plain object. */
export function countBy(incidents, keyFn) {
  const m = {};
  for (const it of incidents) {
    const k = keyFn(it);
    if (k == null) continue;
    m[k] = (m[k] || 0) + 1;
  }
  return m;
}

/**
 * Run the two reconciliation gates. Returns a summary; throws if a gate fails.
 *  1. Coordinate integrity: ≥98% of geocoded incidents fall inside Australia's
 *     bounding box. A lat/lng swap or column shift pushes coordinates outside.
 *  2. State ↔ coordinate agreement: the independent State column and the coarse
 *     coordinate classifier agree for ≥90% of geocoded, state-known incidents.
 */
export function reconcile(incidents) {
  const geo = incidents.filter((it) => it.lat != null && it.lng != null);
  const inBox = geo.filter((it) => inAustralia(it.lat, it.lng)).length;
  const boxPct = geo.length ? (inBox / geo.length) * 100 : 0;

  const comparable = geo.filter((it) => it.st && inAustralia(it.lat, it.lng));
  let agree = 0;
  for (const it of comparable) {
    const target = it.st === 'ACT' ? 'NSW' : it.st; // ACT is landlocked; treat as NSW coast
    if (coordState(it.lat, it.lng) === target) agree++;
  }
  const agreePct = comparable.length ? (agree / comparable.length) * 100 : 0;

  const summary = {
    total: incidents.length,
    geocoded: geo.length,
    inBox,
    boxPct: Number(boxPct.toFixed(2)),
    comparable: comparable.length,
    agree,
    agreePct: Number(agreePct.toFixed(2)),
  };

  if (!(incidents.length >= 900 && incidents.length <= 4000)) {
    throw new Error(`Incident count ${incidents.length} outside expected 900–4000 — parse likely wrong.`);
  }
  if (boxPct < 98) {
    throw new Error(`Only ${boxPct.toFixed(1)}% of geocoded incidents inside Australia (need ≥98%) — coordinate columns likely shifted.`);
  }
  if (agreePct < 90) {
    throw new Error(`State/coordinate agreement ${agreePct.toFixed(1)}% (need ≥90%) — parse likely misaligned.`);
  }
  return summary;
}
