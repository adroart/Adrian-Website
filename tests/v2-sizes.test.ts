import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { FULL_ARCHIVE } from '../data/mockData';
import { CUSTOM_SIZE, seriesSizes, sizeChoicesFor } from '../data/v2/sizes';
import { availabilityFor } from '../utils/originals';

const art = (id: string) => FULL_ARCHIVE.find((a) => a.id === id)!;

describe('v2 sizes: visitors pick their size (Adrian, 16 December)', () => {
  it('offers the piece’s own sizes, then every size its series is made in, then the visitor’s own', () => {
    const choices = sizeChoicesFor(art('MAN-004'));
    assert.deepEqual(choices.map((c) => c.label), ['22 cm', '25 cm', '29 cm', '44 cm', '58 cm', 'Your size']);
    assert.equal(choices[0].origin, 'own');
    assert.equal(choices.at(-1)!.size, CUSTOM_SIZE);
    assert.deepEqual(seriesSizes('Universal Language'), [29, 58, 90]);
  });

  it('gives every work in the catalogue at least its own size and the visitor’s own', () => {
    for (const a of FULL_ARCHIVE) {
      const c = sizeChoicesFor(a);
      assert.ok(c.some((x) => x.origin === 'own'), a.id);
      assert.equal(c.at(-1)!.origin, 'custom', a.id);
      assert.equal(new Set(c.map((x) => x.size)).size, c.length, `${a.id} repeats a size`);
    }
  });

  it('calls a size the piece is not catalogued in made to order, never available or sold', () => {
    const sold = FULL_ARCHIVE.find((a) => a.series === 'Mandala' && a.availability === 'SOLD');
    for (const a of [art('MAN-004'), ...(sold ? [sold] : [])]) {
      assert.equal(availabilityFor(a, '58 cm', []).kind, 'made_to_order');
      assert.equal(availabilityFor(a, CUSTOM_SIZE, []).kind, 'made_to_order');
    }
    assert.notEqual(availabilityFor(art('UL-102'), '90 cm', []).kind, 'available', 'own sizes keep the stock rule');
  });
});
