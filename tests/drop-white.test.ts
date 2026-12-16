import assert from 'node:assert/strict';
import { test } from 'node:test';

import { dropWhite, hasWhiteBackdrop } from '../utils/dropWhite';

/** A square picture: `ground` everywhere, a disc of `piece` in the middle with a white heart. */
function picture(size: number, ground: [number, number, number], piece: [number, number, number]) {
  const d = new Uint8ClampedArray(size * size * 4);
  const c = (size - 1) / 2;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const r = Math.hypot(x - c, y - c);
      // The backdrop greys a little toward the foot, like a studio sweep.
      const fall = Math.round((y / size) * 30);
      const rgb = r < size * 0.08 ? [255, 255, 255] : r < size * 0.3 ? piece : ground.map((v) => v - fall);
      d.set([...rgb, 255], (y * size + x) * 4);
    }
  }
  return d;
}
const alphaAt = (d: Uint8ClampedArray, size: number, x: number, y: number) => d[(y * size + x) * 4 + 3];

test('a white backdrop is dropped out, soft grey sweep and all, and the piece is kept whole', () => {
  const size = 64;
  const d = picture(size, [252, 252, 252], [120, 70, 30]);
  assert.equal(hasWhiteBackdrop(d, size, size), true);
  assert.equal(dropWhite(d, size, size), true);
  assert.equal(alphaAt(d, size, 0, 0), 0);
  assert.equal(alphaAt(d, size, 5, size - 1), 0, 'the greyer foot of the backdrop goes too');
  assert.equal(alphaAt(d, size, 40, 32), 255, 'the piece stays');
  assert.equal(alphaAt(d, size, 32, 32), 255, 'white inside the piece is not joined to the rim, so it stays');
});

test('a photograph with no white backdrop is left exactly as it is', () => {
  const size = 64;
  for (const ground of [[20, 16, 11], [200, 170, 120], [120, 120, 120]] as Array<[number, number, number]>) {
    const d = picture(size, ground, [250, 250, 250]);
    const before = d.slice();
    assert.equal(dropWhite(d, size, size), false);
    assert.deepEqual(d, before);
  }
});
