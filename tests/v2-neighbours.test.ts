import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { FULL_ARCHIVE } from '../data/mockData';
import { ulCardNumber } from '../utils/universalLanguage';
import { neighboursOf } from '../components/v2/piece/neighbours';

describe('v2 piece wayfinder: a piece knows its place in the grid (P20)', () => {
  it('names its family, its place, and wraps previous and next within the family', () => {
    const ul = FULL_ARCHIVE.filter((a) => a.coverImage && a.series === 'Universal Language');
    assert.ok(ul.length > 2);
    const n = neighboursOf(ul[0])!;
    assert.equal(n.group, 'Universal Language');
    assert.equal(n.count, ul.length);
    assert.ok(n.index >= 1 && n.index <= n.count);
    assert.equal(n.prev?.series, 'Universal Language');
    assert.equal(n.next?.series, 'Universal Language');
    assert.notEqual(n.prev?.id, ul[0].id);
    // Stepping next then previous comes home.
    assert.equal(neighboursOf(n.next!)!.prev?.id, ul[0].id);
  });

  it('gives each of the 64 its own number as its place (journeys J15)', () => {
    for (const a of FULL_ARCHIVE.filter((w) => w.coverImage && w.series === 'Universal Language')) {
      assert.equal(neighboursOf(a)!.index, ulCardNumber(a.coverImage), a.id);
    }
  });

  it('returns nothing for a work that is not on the grid', () => {
    assert.equal(neighboursOf({ id: 'NOPE-0' }), null);
  });
});
