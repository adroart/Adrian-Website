import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { describe, it } from 'node:test';

import { readScreen } from '../components/v2/collection/filters';
import { lightAt, lightFromScroll, lightFromTilt, MOVING_LIGHTS } from '../components/v2/piece/movingLights';
import { CUTOUTS } from '../data/v2/cutouts';
import { THREE_WAYS, threeWays } from '../data/v2/threeWays';

describe('light that moves over a piece (P56)', () => {
  const box = { left: 100, top: 100, width: 200, height: 100 };
  it('stands where the pointer is, and leaves when the pointer is far away', () => {
    assert.deepEqual(lightAt(200, 150, box), { x: 0, y: 0 });
    assert.deepEqual(lightAt(300, 100, box), { x: 1, y: -1 });
    assert.equal(lightAt(900, 150, box), null);
    assert.equal(lightAt(0, 0, { left: 0, top: 0, width: 0, height: 0 }), null);
  });
  it('crosses from one side to the other as a phone scrolls or tilts', () => {
    assert.equal(lightFromScroll({ top: 800, height: 200 }, 800).x, -1);
    assert.equal(lightFromScroll({ top: -200, height: 200 }, 800).x, 1);
    const first = { beta: 40, gamma: 0 };
    assert.equal(lightFromTilt({ beta: 40, gamma: 20 }, first).x, 1);
    assert.equal(lightFromTilt({ beta: 40, gamma: -45 }, first).x, -1);
  });
  it('has the depth picture and the cut-out it lies over, for every piece named', () => {
    for (const [id, { depth }] of Object.entries(MOVING_LIGHTS)) {
      assert.ok(existsSync(`public${depth}`), depth);
      assert.ok(CUTOUTS[id], id);
    }
  });
});

describe('three pieces before all of them (A47)', () => {
  it('names three pieces that exist and have a clean cut-out', () => {
    assert.equal(threeWays().length, 3);
    for (const { workId } of THREE_WAYS) assert.ok(CUTOUTS[workId], workId);
  });
  it('opens only on the plain address: anything asked for is what opens', () => {
    const screen = (q: string) => readScreen(new URLSearchParams(q));
    assert.equal(screen(''), 'three');
    assert.equal(screen('utm_source=letter&fbclid=x'), 'three');
    assert.equal(screen('view=wander'), 'wander');
    assert.equal(screen('wo=UL-102'), 'wander');
    assert.equal(screen('available=1'), 'all');
    assert.equal(screen('series=Mandalas'), 'all');
  });
});
