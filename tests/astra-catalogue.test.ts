import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { FULL_ARCHIVE } from '../data/mockData.ts';
import { BATCH_SIZE, buildBatches, checkBatch, type OutputRow } from '../scripts/astra-catalogue.ts';

const batches = buildBatches();

function goodRow(item: (typeof batches)[number][number]): OutputRow {
  const ul = FULL_ARCHIVE.find((art) => art.id === item.id)?.series === 'Universal Language';
  return {
    id: item.id,
    heroImage: item.images[0].imageId,
    colors: ['natural wood', 'gold'],
    scale: 'medium',
    builtInLight: 'no',
    photoGaps: ['in-room scale'],
    altText: ul ? null : 'Layered wooden mandala in warm natural tones, seen from the front.',
    family: 'Layered mandalas',
    notes: '',
    confidence: 'medium',
  };
}

describe('Astra catalogue sweep', () => {
  it('covers every catalogue work once, in batches of at most 20, plus one jewelry batch', () => {
    const works = batches.slice(0, -1).flat();
    assert.equal(works.length, FULL_ARCHIVE.length);
    assert.equal(new Set(works.map((w) => w.id)).size, FULL_ARCHIVE.length);
    for (const batch of batches) assert.ok(batch.length <= BATCH_SIZE);
    assert.ok(batches.at(-1)!.every((item) => item.kind === 'jewelry photo'));
  });

  it('accepts a complete, well-formed batch', () => {
    const input = batches[0];
    assert.deepEqual(checkBatch(input, input.map(goodRow)), []);
  });

  it('rejects missing rows, foreign ids, bad hero images, banned words and UL alt text', () => {
    const input = batches[0];
    const rows = input.map(goodRow);
    const ul = rows.findIndex((r) => r.altText === null);
    const other = rows.findIndex((r) => r.altText !== null);
    const broken = rows.slice(1).map((r) => ({ ...r }));
    broken.push({ ...rows[0], id: 'NOT-A-WORK' });
    if (ul > 0) broken[ul - 1].altText = 'Some alt text that the site already writes itself.';
    if (other > 0) broken[other - 1].altText = 'A lovely piece of wall art — in wood.';
    broken[broken.length - 2].heroImage = 'not-an-image';
    const problems = checkBatch(input, broken).join('\n');
    assert.match(problems, new RegExp(`${input[0].id}: missing from output`));
    assert.match(problems, /NOT-A-WORK.*not in this batch/);
    assert.match(problems, /heroImage is not one of its images/);
    if (ul > 0) assert.match(problems, /leave altText null/);
    if (other > 0) {
      assert.match(problems, /wall art/);
      assert.match(problems, /em or en dash/);
    }
  });
});
