/**
 * Regenerates data/v2/cardReadings.json from the Mandala Codes corpus: the
 * Universal Language reading of each of the 64, the first section of its card.
 *
 *   node scripts/sync-card-readings.mjs [path to oracle-corpus.json]
 *
 * The cards have one home, Mandala Codes. This is a copy so the site builds
 * from its own files. Never edit the copy: change the card there, then run this.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const from = process.argv[2] ?? resolve(here, '../../mandalacodes/data/oracle-corpus.json');
const { cards } = JSON.parse(readFileSync(from, 'utf8'));

const readings = {};
for (const { number, glance } of cards) readings[number] = glance.reading.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
if (Object.keys(readings).length !== 64 || Object.values(readings).some((r) => r.length === 0)) {
  console.error('Expected a reading for each of the 64 cards. Nothing written.');
  process.exit(1);
}
writeFileSync(resolve(here, '../data/v2/cardReadings.json'), `${JSON.stringify(readings, null, 1)}\n`);
console.log('64 readings written to data/v2/cardReadings.json');
