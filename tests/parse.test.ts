// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Ben Richardson <hi@ben.gy>
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  parseTsv,
  canonOutcome,
  canonState,
  canonSpecies,
  canonActivity,
  canonProvoked,
  canonSex,
  intOrNull,
  floatOrNull,
  timeToMinutes,
  periodOfDay,
  coordState,
  inAustralia,
  toIncidents,
  reconcile,
} from '../pipeline/parse.mjs';

const HEADER =
  'Incident.day\tIncident.month\tIncident.year\tVictim.injury\tState\tLocation\tLatitude\tLongitude\tShark.common.name\tShark.length.m\tProvoked.unprovoked\tNo.sharks\tVictim.activity\tInjury.location\tInjury.severity\tVictim.gender\tVictim.age\tTime.of.incident';
const row = (cells: string[]) => cells.join('\t');

describe('parseTsv', () => {
  it('reads a header + rows into objects', () => {
    const txt = HEADER + '\n' + row(['1', '1', '2020', 'fatal', 'NSW', 'byron bay', '-28.6', '153.6', 'white shark', '4.2', 'unprovoked', '', 'swimming', 'leg', 'major lacerations', 'male', '30', '14:30']);
    const rows = parseTsv(txt);
    expect(rows).toHaveLength(1);
    expect(rows[0]['Victim.injury']).toBe('fatal');
    expect(rows[0]['Shark.common.name']).toBe('white shark');
  });
  it('strips a BOM and blank lines', () => {
    const txt = '﻿' + HEADER + '\n\n' + row(['1', '1', '2001', 'injured', 'WA', 'x', '-32', '115', 'tiger shark', '', 'provoked', '', 'diving', '', '', 'male', '', '']) + '\n';
    expect(parseTsv(txt)).toHaveLength(1);
  });
});

describe('canonicalisers', () => {
  it('outcomes collapse unknown vocabulary', () => {
    expect(canonOutcome('Fatal')).toBe('fatal');
    expect(canonOutcome('injured')).toBe('injured');
    expect(canonOutcome('')).toBe('unknown');
    expect(canonOutcome('weird')).toBe('unknown');
  });
  it('states validate and upper-case', () => {
    expect(canonState('nsw')).toBe('NSW');
    expect(canonState('QLD')).toBe('QLD');
    expect(canonState('')).toBe(null);
    expect(canonState('XYZ')).toBe(null);
  });
  it('species map to keys, including compound labels and the big three', () => {
    expect(canonSpecies('white shark')).toBe('white');
    expect(canonSpecies('Tiger Shark')).toBe('tiger');
    expect(canonSpecies('bull shark')).toBe('bull');
    expect(canonSpecies('wobbegong')).toBe('wobbegong');
    expect(canonSpecies('')).toBe('unidentified');
    expect(canonSpecies('something else entirely')).toBe('unidentified');
  });
  it('activities fold boarding→board-riding and standing→wading', () => {
    expect(canonActivity('boarding')).toBe('board-riding');
    expect(canonActivity('surfing')).toBe('board-riding');
    expect(canonActivity('other: standing in water')).toBe('wading');
    expect(canonActivity('scuba diving')).toBe('diving');
    expect(canonActivity('')).toBe('other');
  });
  it('provoked is a tri-state', () => {
    expect(canonProvoked('provoked')).toBe(true);
    expect(canonProvoked('unprovoked')).toBe(false);
    expect(canonProvoked('')).toBe(null);
  });
  it('sex coerces stray numeric values to unknown', () => {
    expect(canonSex('male')).toBe('male');
    expect(canonSex('female')).toBe('female');
    expect(canonSex('32')).toBe('unknown'); // real column-shift artefact in the source
    expect(canonSex('')).toBe('unknown');
  });
});

describe('numeric + time parsing', () => {
  it('intOrNull enforces bounds', () => {
    expect(intOrNull('30', 0, 110)).toBe(30);
    expect(intOrNull('200', 0, 110)).toBe(null);
    expect(intOrNull('', 0, 110)).toBe(null);
    expect(intOrNull('abc')).toBe(null);
  });
  it('floatOrNull parses decimals with bounds', () => {
    expect(floatOrNull('4.2', 0, 12)).toBeCloseTo(4.2);
    expect(floatOrNull('-33.8', -60, 0)).toBeCloseTo(-33.8);
    expect(floatOrNull('99', 0, 12)).toBe(null);
  });
  it('timeToMinutes handles 14:30 and 1430', () => {
    expect(timeToMinutes('14:30')).toBe(870);
    expect(timeToMinutes('0930')).toBe(570);
    expect(timeToMinutes('')).toBe(null);
    expect(timeToMinutes('25:00')).toBe(null);
  });
  it('periodOfDay buckets sensibly', () => {
    expect(periodOfDay(360)).toBe('dawn');
    expect(periodOfDay(720)).toBe('day');
    expect(periodOfDay(1100)).toBe('dusk');
    expect(periodOfDay(60)).toBe('night');
    expect(periodOfDay(null)).toBe(null);
  });
});

describe('coordinate helpers', () => {
  it('classifies coordinates to states', () => {
    expect(coordState(-32, 115.8)).toBe('WA'); // Perth
    expect(coordState(-27.5, 153)).toBe('QLD'); // Brisbane
    expect(coordState(-37.8, 144.9)).toBe('VIC'); // Melbourne
    expect(coordState(-42.9, 147.3)).toBe('TAS'); // Hobart
    expect(coordState(-12.4, 130.8)).toBe('NT'); // Darwin
  });
  it('inAustralia rejects out-of-box coordinates (e.g. a lat/lng swap)', () => {
    expect(inAustralia(-33.8, 151.2)).toBe(true);
    expect(inAustralia(151.2, -33.8)).toBe(false); // swapped
    expect(inAustralia(10, 100)).toBe(false);
  });
});

describe('toIncidents + reconciliation gates', () => {
  const good = [
    ['1', '1', '2020', 'fatal', 'NSW', 'byron bay', '-28.6', '153.6', 'white shark', '4.2', 'unprovoked', '', 'swimming', 'leg', 'major', 'male', '30', '14:30'],
    ['2', '2', '2019', 'injured', 'WA', 'gracetown', '-33.86', '115.0', 'tiger shark', '', 'unprovoked', '', 'boarding', 'arm', 'minor', 'male', '25', ''],
    ['3', '12', '2018', 'uninjured', 'QLD', 'noosa', '-26.4', '153.1', 'wobbegong', '', 'provoked', '', 'diving', 'hand', '', 'female', '40', '0800'],
  ];
  it('builds validated incident records', () => {
    const inc = toIncidents(parseTsv(HEADER + '\n' + good.map(row).join('\n')));
    expect(inc).toHaveLength(3);
    expect(inc[0].out).toBe('fatal');
    expect(inc[0].sp).toBe('white');
    expect(inc[1].act).toBe('board-riding');
    expect(inc[0].prov).toBe(false);
  });

  it('passes on the real committed dataset', () => {
    const p = path.resolve(process.cwd(), 'public/data/incidents.json');
    const incidents = JSON.parse(fs.readFileSync(p, 'utf8'));
    const summary = reconcile(incidents);
    expect(summary.boxPct).toBeGreaterThanOrEqual(98);
    expect(summary.agreePct).toBeGreaterThanOrEqual(90);
    expect(summary.total).toBeGreaterThan(900);
  });

  it('FAILS when latitude/longitude are swapped (coordinate integrity gate)', () => {
    const p = path.resolve(process.cwd(), 'public/data/incidents.json');
    const incidents = JSON.parse(fs.readFileSync(p, 'utf8')).map((it: any) => ({ ...it, lat: it.lng, lng: it.lat }));
    expect(() => reconcile(incidents)).toThrow(/inside Australia/i);
  });

  it('FAILS when the state column is shifted off its coordinates (agreement gate)', () => {
    const p = path.resolve(process.cwd(), 'public/data/incidents.json');
    const rotate: Record<string, string> = { NSW: 'WA', WA: 'NSW', QLD: 'SA', SA: 'QLD', VIC: 'NT', NT: 'VIC', TAS: 'QLD' };
    const incidents = JSON.parse(fs.readFileSync(p, 'utf8')).map((it: any) => ({ ...it, st: it.st ? rotate[it.st] ?? it.st : it.st }));
    expect(() => reconcile(incidents)).toThrow(/agreement/i);
  });
});
