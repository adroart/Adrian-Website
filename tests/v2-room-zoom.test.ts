import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { AT_REST, MAX_ROOM_ZOOM, minZoom, panRoom, placeRoom, zoomRoom } from '../utils/v2/roomZoom';

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);

const stage = { width: 1000, height: 700 };
const base = { width: 1050, height: 700, left: -25, top: 0 };
const phone = { width: 390, height: 480 };
const wide = { width: 800, height: 480, left: -205, top: 0 };

describe('zooming the room in Spaces (S16)', () => {
  it('stands exactly where the page put it at rest', () => {
    assert.deepEqual(placeRoom(AT_REST, base, stage), base);
  });
  it('keeps the point under the hand under it, and the room at its own proportions', () => {
    const v = zoomRoom(AT_REST, base, stage, 2, 400, 300);
    const p = placeRoom(v, base, stage);
    near((400 - p.left) / p.width, (400 - base.left) / base.width);
    near((300 - p.top) / p.height, 300 / 700);
    near(p.width / p.height, base.width / base.height);
  });
  it('never goes past the closest view or shows an empty edge', () => {
    let v = zoomRoom(AT_REST, base, stage, 50, 0, 0);
    assert.equal(v.z, MAX_ROOM_ZOOM);
    v = panRoom(v, base, stage, 9999, -9999);
    const p = placeRoom(v, base, stage);
    near(p.left, 0);
    near(p.top + p.height, stage.height);
  });
  it('comes back to rest on a computer, and out to the whole room on a phone', () => {
    assert.deepEqual(zoomRoom(zoomRoom(AT_REST, base, stage, 3, 10, 10), base, stage, 0.01, 500, 300), AT_REST);
    near(minZoom(wide, phone), 390 / 800);
    const p = placeRoom(zoomRoom(AT_REST, wide, phone, 0.01, 100, 100), wide, phone);
    near(p.width, 390);
    near(p.left, 0);
    assert.ok(p.top > 0);
  });
});
