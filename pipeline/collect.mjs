// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Ben Richardson <hi@ben.gy>
/**
 * collect.mjs — download the Australian Shark-Incident Database into
 * pipeline/.cache/. One public source, no auth, no key:
 *
 *   cjabradshaw/AustralianSharkIncidentDatabase — data/injurydat.txt
 *   (the living public version; MIT-licensed; accompanies Riley et al. 2022,
 *   Scientific Data 9:378, doi:10.1038/s41597-022-01453-9).
 *
 * State boundaries are vendored in the repo (pipeline/au-states.geojson, an
 * ABS ASGS 2021 derivative) so CI reconciles without the factory patterns dir.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = path.join(ROOT, 'pipeline', '.cache');

const SRC = 'https://raw.githubusercontent.com/cjabradshaw/AustralianSharkIncidentDatabase/main/data/injurydat.txt';
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';

const log = (m) => process.stdout.write(`[collect] ${m}\n`);

function main() {
  fs.mkdirSync(CACHE, { recursive: true });
  const dest = path.join(CACHE, 'injurydat.txt');
  log(`fetch   ${SRC}`);
  execFileSync('curl', ['-sSL', '--fail', '--retry', '3', '--retry-delay', '2', '-A', UA, '-o', dest, SRC], {
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  const size = fs.statSync(dest).size;
  if (size < 50_000) throw new Error(`Downloaded ${SRC} but got only ${size} bytes — source may have moved.`);
  log(`ok      injurydat.txt (${size.toLocaleString()} bytes)`);

  const geo = path.join(ROOT, 'pipeline', 'au-states.geojson');
  if (!fs.existsSync(geo)) throw new Error('Missing vendored pipeline/au-states.geojson (ABS ASGS state boundaries).');
  log(`ok      au-states.geojson vendored (${fs.statSync(geo).size.toLocaleString()} bytes)`);
  log('all sources ready');
}

main();
