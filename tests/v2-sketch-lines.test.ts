import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { sketchLines } from '../utils/v2/sketchLines';

describe('sketch lines around a finished piece', () => {
  it('draws rings, one radial guide per fold, two polygons and compass arcs, in order', () => {
    const lines = sketchLines(12);
    assert.equal(lines.filter((l) => l.kind === 'ring').length, 3);
    assert.equal(lines.filter((l) => l.kind === 'radial').length, 12);
    assert.equal(lines.filter((l) => l.kind === 'polygon').length, 2);
    assert.equal(lines.filter((l) => l.kind === 'arc').length, 6);
    assert.deepEqual(lines.map((l) => l.order), lines.map((_, i) => i));
    for (const l of lines) assert.ok(l.length > 0 && Number.isFinite(l.length));
  });

  it('stays inside the 1000 box', () => {
    for (const l of sketchLines(8)) {
      for (const n of l.d.match(/-?\d+(\.\d+)?/g)!.map(Number)) assert.ok(n >= 0 && n <= 1000, `${n} in ${l.d}`);
    }
  });
});
