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

describe('the wide drawing for the Making opening', () => {
  it('reaches both edges of the band and keeps its order', async () => {
    const { sketchLinesWide } = await import('../utils/v2/sketchLines');
    const lines = sketchLinesWide();
    assert.ok(lines.length > 20);
    const xs = lines.flatMap((l) => l.d.match(/-?\d+(\.\d+)?/g)!.map(Number).filter((_, i) => i % 2 === 0));
    assert.ok(Math.min(...xs) <= 100 && Math.max(...xs) >= 1900);
    for (let i = 1; i < lines.length; i += 1) assert.ok(lines[i].order > lines[i - 1].order);
  });
});
