// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Ben Richardson <hi@ben.gy>
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { Incident } from '../src/types';
import {
  outcomeCounts,
  fatalPct,
  decadeSeries,
  speciesStats,
  activityStats,
  stateStats,
  monthCounts,
  ageBins,
  decadeBins,
  buildInsights,
  median,
} from '../src/analysis';

function inc(p: Partial<Incident>, id = 0): Incident {
  return {
    id, y: 2020, m: 1, d: 1, out: 'injured', st: 'NSW', loc: 'x', lat: -30, lng: 152,
    sp: 'white', len: null, prov: false, act: 'swimming', injloc: '', sev: '', sex: 'male', age: 30, time: null, pod: null,
    ...p,
  };
}

const fixture: Incident[] = [
  inc({ id: 0, y: 1901, out: 'fatal', sp: 'white', act: 'swimming', st: 'NSW', m: 1 }),
  inc({ id: 1, y: 1905, out: 'fatal', sp: 'tiger', act: 'swimming', st: 'QLD', m: 2 }),
  inc({ id: 2, y: 1907, out: 'injured', sp: 'white', act: 'board-riding', st: 'WA', m: 12 }),
  inc({ id: 3, y: 2001, out: 'injured', sp: 'bull', act: 'board-riding', st: 'NSW', m: 1 }),
  inc({ id: 4, y: 2005, out: 'uninjured', sp: 'wobbegong', act: 'diving', prov: true, st: 'QLD', m: 6 }),
  inc({ id: 5, y: 2010, out: 'injured', sp: 'wobbegong', act: 'wading', prov: true, st: 'WA', m: 1 }),
  inc({ id: 6, y: 2012, out: 'fatal', sp: 'white', act: 'swimming', st: 'SA', m: 2 }),
];

describe('outcome + fatal rate', () => {
  it('counts outcomes and computes fatal share of known', () => {
    const c = outcomeCounts(fixture);
    expect(c.fatal).toBe(3);
    expect(c.injured).toBe(3);
    expect(c.uninjured).toBe(1);
    expect(fatalPct(c)).toBeCloseTo((3 / 7) * 100, 5);
  });
  it('median works', () => {
    expect(median([1, 2, 3])).toBe(2);
    expect(median([1, 2, 3, 4])).toBe(2.5);
    expect(median([])).toBe(null);
  });
});

describe('decadeSeries', () => {
  it('buckets by decade and flags the partial trailing decade', () => {
    const d = decadeSeries(fixture, 2012);
    const d1900 = d.find((r) => r.decade === 1900)!;
    expect(d1900.total).toBe(3);
    expect(d1900.fatal).toBe(2);
    const d2010 = d.find((r) => r.decade === 2010)!;
    expect(d2010.partial).toBe(true);
  });
});

describe('speciesStats / activityStats / stateStats', () => {
  it('species roll up with fatal rates and big3 flag', () => {
    const s = speciesStats(fixture);
    const white = s.find((r) => r.key === 'white')!;
    expect(white.total).toBe(3);
    expect(white.fatal).toBe(2);
    expect(white.big3).toBe(true);
    const wob = s.find((r) => r.key === 'wobbegong')!;
    expect(wob.fatal).toBe(0);
    expect(wob.big3).toBe(false);
  });
  it('activities carry provoked counts', () => {
    const a = activityStats(fixture);
    const diving = a.find((r) => r.key === 'diving')!;
    expect(diving.provoked).toBe(1);
    const swimming = a.find((r) => r.key === 'swimming')!;
    expect(swimming.total).toBe(3);
    expect(swimming.fatal).toBe(3);
  });
  it('states compute per-million from population', () => {
    const st = stateStats(fixture);
    const nsw = st.find((r) => r.st === 'NSW')!;
    expect(nsw.total).toBe(2);
    expect(nsw.perMillion).toBeGreaterThan(0);
  });
});

describe('seasonality + histograms', () => {
  it('monthCounts sums to dated incidents', () => {
    const m = monthCounts(fixture);
    expect(m).toHaveLength(12);
    expect(m.reduce((a, b) => a + b, 0)).toBe(7);
    expect(m[0]).toBe(3); // three January incidents
  });
  it('ageBins and decadeBins partition without loss', () => {
    const ab = ageBins(fixture);
    expect(ab.reduce((s, b) => s + b.count, 0)).toBe(fixture.filter((f) => f.age != null).length);
    const db = decadeBins(fixture);
    expect(db.reduce((s, b) => s + b.count, 0)).toBe(fixture.filter((f) => f.y != null).length);
  });
});

describe('buildInsights', () => {
  it('produces non-empty, well-formed insight cards on the real data', () => {
    const p = path.resolve(process.cwd(), 'public/data/incidents.json');
    const incidents = JSON.parse(fs.readFileSync(p, 'utf8')) as Incident[];
    const ins = buildInsights(incidents, 2022);
    expect(ins.length).toBeGreaterThanOrEqual(5);
    for (const i of ins) {
      expect(i.title.length).toBeGreaterThan(0);
      expect(i.body).not.toMatch(/NaN|undefined|Infinity/);
      expect(['info', 'warn', 'alert', 'good']).toContain(i.severity);
    }
  });
});
