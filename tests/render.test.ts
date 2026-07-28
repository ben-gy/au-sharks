// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Ben Richardson <hi@ben.gy>
/**
 * Headless jsdom render of every non-map view + all three drawers + the About
 * modal against the REAL built data, asserting the visible text never contains
 * NaN / undefined / Infinity and that the key visualisations produce marks. The
 * map view is excluded — Leaflet needs real layout — and is covered by the
 * production real-click verification.
 */
import { describe, expect, it, beforeAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { Dataset } from '../src/data';
import type { Incident, Meta } from '../src/types';
import type { ViewContext } from '../src/viewContext';
import { renderOverview } from '../src/views/overview';
import { renderTime } from '../src/views/time';
import { renderSpecies } from '../src/views/species';
import { renderActivities } from '../src/views/activities';
import { renderSeasonality } from '../src/views/seasonality';
import { renderExplorer } from '../src/views/explorer';
import { renderInsights } from '../src/views/insights';
import { createDrawers } from '../src/components/drawer';
import { createAbout } from '../src/components/about';

const BAD = /\bNaN\b|\bundefined\b|\bInfinity\b/;

let data: Dataset;
let ctx: ViewContext;

beforeAll(() => {
  const dir = path.resolve(process.cwd(), 'public/data');
  const incidents = JSON.parse(fs.readFileSync(path.join(dir, 'incidents.json'), 'utf8')) as Incident[];
  const meta = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8')) as Meta;
  data = { meta, incidents, byId: new Map(incidents.map((i) => [i.id, i])) };
  ctx = { data, openIncident: () => {}, openState: () => {}, openSpecies: () => {}, goTo: () => {} };
});

const VIEWS: Array<[string, (root: HTMLElement, ctx: ViewContext) => void]> = [
  ['overview', renderOverview],
  ['time', renderTime],
  ['species', renderSpecies],
  ['activities', renderActivities],
  ['seasonality', renderSeasonality],
  ['explorer', renderExplorer],
  ['insights', renderInsights],
];

describe('views render cleanly against the real data', () => {
  for (const [name, render] of VIEWS) {
    it(`${name} renders with content and no NaN/undefined/Infinity`, () => {
      const root = document.createElement('div');
      document.body.appendChild(root);
      render(root, ctx);
      expect(root.children.length).toBeGreaterThan(0);
      expect(root.textContent || '').not.toMatch(BAD);
      // SVG marks present where expected.
      if (name === 'species') {
        expect(root.querySelectorAll('svg.treemap rect').length).toBeGreaterThan(3);
        expect(root.querySelectorAll('table.matrix td').length).toBeGreaterThan(10);
      }
      if (name === 'overview' || name === 'time' || name === 'seasonality') {
        expect(root.querySelectorAll('svg').length).toBeGreaterThan(0);
      }
      if (name === 'explorer') {
        expect(root.querySelectorAll('tbody[data-role="rows"] tr').length).toBeGreaterThan(50);
      }
      root.remove();
    });
  }
});

describe('drawers + about render cleanly', () => {
  it('incident, state and species drawers open with clean content', () => {
    const drawers = createDrawers(data, () => {});
    const firstWithLoc = data.incidents.find((i) => i.loc && i.st)!;

    drawers.openIncident(firstWithLoc.id);
    let drawer = document.querySelector('.drawer') as HTMLElement;
    expect(drawer).toBeTruthy();
    expect(drawer.textContent || '').not.toMatch(BAD);
    expect(drawer.querySelector('.mini-row, .kv-value')).toBeTruthy();

    drawers.openState('NSW');
    drawer = document.querySelector('.drawer') as HTMLElement;
    expect(drawer.textContent || '').not.toMatch(BAD);
    expect(drawer.querySelector('.mix-bar')).toBeTruthy();

    drawers.openSpecies('white');
    drawer = document.querySelector('.drawer') as HTMLElement;
    expect(drawer.textContent || '').not.toMatch(BAD);
    expect(drawer.querySelector('.mr-row')).toBeTruthy();
  });

  it('About modal renders clean', () => {
    const about = createAbout(data.meta);
    about.open();
    const modal = document.querySelector('.modal') as HTMLElement;
    expect(modal).toBeTruthy();
    expect(modal.textContent || '').not.toMatch(BAD);
    about.close();
  });
});
