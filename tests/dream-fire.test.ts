import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { REST, createFire, feed, fireCentre, isFeeding, step, wordsToFeed } from '../utils/dreamFire.ts';

function run(look: 'fire' | 'galaxy' | 'seed', seconds: number, s = createFire()) {
  for (let t = 0; t < seconds; t += 1 / 60) step(s, 1 / 60, look, 800, 600);
  return s;
}

describe('the dream fire', () => {
  it('bursts words apart, gathers them, and takes every one into the fire', () => {
    const s = createFire();
    feed(s, 'That the house stays warm for whoever comes', { x: 400, y: 500 });
    assert.equal(s.seeds.length, 8);
    run('fire', 0.4, s);
    const spread = Math.max(...s.seeds.map((x) => Math.hypot(x.x - x.homeX, x.y - x.homeY)));
    assert.ok(spread > 20, 'the words have burst apart');
    run('fire', 1.2, s);
    assert.ok(s.seeds.every((x) => x.phase !== 'burst'));
    run('fire', 4, s);
    assert.equal(isFeeding(s), false, 'every word reached the fire');
    assert.ok(s.sparks.length > 0, 'the fire threw sparks');
    assert.ok(s.heat > REST, 'the fire flared');
  });

  it('never passes full heat, however much it is fed, and settles back to rest', () => {
    const s = createFire();
    for (let i = 0; i < 40; i += 1) feed(s, 'light light light light light light', { x: 100, y: 100 });
    run('galaxy', 6, s);
    assert.ok(s.heat < 1);
    run('galaxy', 120, s);
    assert.ok(Math.abs(s.heat - REST) < 0.01);
  });

  it('is the same every time for the same seed, in every look', () => {
    for (const look of ['fire', 'galaxy', 'seed'] as const) {
      const a = createFire(3);
      const b = createFire(3);
      feed(a, 'one two three', { x: 200, y: 300 });
      feed(b, 'one two three', { x: 200, y: 300 });
      run(look, 1.7, a);
      run(look, 1.7, b);
      assert.deepEqual(a.seeds.map((x) => [x.x, x.y]), b.seeds.map((x) => [x.x, x.y]));
    }
  });

  it('trims a long offering to a fair handful and ignores an empty one', () => {
    assert.equal(wordsToFeed('a '.repeat(100)).length, 24);
    const s = createFire();
    feed(s, '   ', { x: 0, y: 0 });
    assert.equal(s.seeds.length, 0);
    assert.deepEqual(fireCentre(800, 600), { x: 400, y: 348 });
  });
});
