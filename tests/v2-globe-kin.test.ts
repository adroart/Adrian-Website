import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { kinLines, seriesOf } from '../components/v2/foundation/globe/kin';

describe('globe kin lines (G53, G54)', () => {
  const lights = [
    { artworkIds: ['SIG-112'] }, // 0, Bali
    { artworkIds: ['SIG-105'] }, // 1, Bali
    { artworkIds: ['UL-102'] }, // 2, Lisbon
    { artworkIds: ['UL-102'] }, // 3, Kyoto: the same design as 2
    { artworkIds: ['UL-104'] }, // 4, Berlin: same series as 2
    { artworkIds: ['SIG-108'] }, // 5, Denpasar: same series as 0
  ];
  const clusterOf = [0, 0, 1, 2, 3, 4];

  it('reads a series from an id', () => {
    assert.equal(seriesOf('UL-104'), 'UL');
    assert.equal(seriesOf('LC-122'), 'LC');
  });

  it('draws nothing at rest', () => {
    assert.deepEqual(kinLines(lights, clusterOf, [-1, -1]), []);
  });

  it('joins the exact same design clearly and the same series faintly, never by place', () => {
    const lines = kinLines(lights, clusterOf, [1]);
    assert.deepEqual(lines.find((l) => l.a === 1 && l.b === 2), { a: 1, b: 2, kin: 'design' });
    assert.deepEqual(lines.find((l) => l.a === 1 && l.b === 3), { a: 1, b: 3, kin: 'series' });
    assert.ok(!lines.some((l) => l.a === 0 || l.b === 0), 'no line to the studio for being a neighbour');
  });

  it('a one-off at the studio reaches only its series, and nothing in its own place', () => {
    const lines = kinLines(lights, clusterOf, [0]);
    assert.deepEqual(lines, [{ a: 0, b: 4, kin: 'series' }]);
  });

  it('caps the faint series lines so a series never becomes a web', () => {
    const many = [{ artworkIds: ['UL-1'] }, ...Array.from({ length: 30 }, (_, i) => ({ artworkIds: [`UL-${i + 2}`] }))];
    assert.equal(kinLines(many, many.map((_, i) => i), [0], 6).length, 6);
  });
});
