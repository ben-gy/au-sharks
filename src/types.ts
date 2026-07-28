// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Ben Richardson <hi@ben.gy>

export type Outcome = 'fatal' | 'injured' | 'uninjured' | 'unknown';

export type ViewId =
  | 'overview'
  | 'map'
  | 'time'
  | 'species'
  | 'activities'
  | 'seasonality'
  | 'explorer'
  | 'insights';

/** One shark–human incident. Mirrors pipeline/aggregate.mjs output exactly. */
export interface Incident {
  id: number;
  y: number | null;
  m: number | null;
  d: number | null;
  out: Outcome;
  st: string | null;
  loc: string;
  lat: number | null;
  lng: number | null;
  sp: string;
  len: number | null;
  prov: boolean | null;
  act: string;
  injloc: string;
  sev: string;
  sex: 'male' | 'female' | 'unknown';
  age: number | null;
  time: number | null;
  pod: 'dawn' | 'day' | 'dusk' | 'night' | null;
}

export interface National {
  total: number;
  fatal: number;
  injured: number;
  uninjured: number;
  unknownOutcome: number;
  known: number;
  fatalPct: number;
  survivePct: number;
  provoked: number;
  unprovoked: number;
  provokedPct: number;
  geocoded: number;
  states: number;
  species: number;
  male: number;
  female: number;
  malePct: number;
  medianAge: number | null;
  topState: { st: string; n: number } | null;
  topSpecies: { sp: string; n: number } | null;
  peakMonth: { m: number; n: number } | null;
  fatalRateEarly: number | null;
  fatalRateRecent: number | null;
}

export interface Meta {
  dataFrom: number;
  dataThrough: number;
  spanYears: number;
  sourceVersion: string;
  national: National;
  reconciliation: {
    total: number;
    geocoded: number;
    inBox: number;
    boxPct: number;
    comparable: number;
    agree: number;
    agreePct: number;
  };
  sources: {
    asid: string;
    taronga: string;
    paper: string;
    boundaries: string;
  };
}
