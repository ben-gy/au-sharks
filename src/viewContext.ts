// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Ben Richardson <hi@ben.gy>
import type { Dataset } from './data';
import type { ViewId } from './types';

export interface ViewContext {
  data: Dataset;
  openIncident: (id: number) => void;
  openState: (st: string) => void;
  openSpecies: (key: string) => void;
  goTo: (view: ViewId) => void;
}
