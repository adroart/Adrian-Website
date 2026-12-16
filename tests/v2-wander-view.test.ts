import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CELL } from '../components/v2/collection/gridField';
import { arrivalScale, cellsAcross, depthOf, MAX_SCALE, MIN_SCALE, restView, scaleAt, TEACH_MS, teachFrame } from '../components/v2/collection/wanderView';

test('the resting view cuts works with both side edges, on a phone and a desk', () => {
  for (const w of [390, 820, 1440, 2200]) {
    const view = restView({ w, h: 800 });
    const across = w / (CELL * view.scale);
    // Never a whole number of cells: something is always running off the edge.
    assert.ok(Math.abs(across - Math.round(across)) > 0.15, `${w}: ${across}`);
    assert.equal(across.toFixed(2), Math.max(cellsAcross(w), w / CELL).toFixed(2));
    // One work sits dead centre.
    assert.equal(view.x, CELL / 2);
    assert.equal(view.y, CELL / 2);
  }
});

test('a regathered grid keeps the depth the visitor chose', () => {
  assert.equal(restView({ w: 1440, h: 900 }, 1.25).scale, 1.25);
});

test('arrival starts well out, never past the furthest view', () => {
  assert.ok(arrivalScale(0.5) < 0.2);
  assert.equal(arrivalScale(0.2), MIN_SCALE);
});

test('the depth line runs evenly from the furthest view to the closest', () => {
  assert.equal(depthOf(MIN_SCALE), 0);
  assert.equal(depthOf(MAX_SCALE), 1);
  assert.equal(depthOf(99), 1);
  const mid = scaleAt(0.5);
  assert.ok(Math.abs(mid * mid - MIN_SCALE * MAX_SCALE) < 1e-9, 'half way is the geometric middle');
  for (const k of [0, 0.2, 0.61, 1]) assert.ok(Math.abs(depthOf(scaleAt(k)) - k) < 1e-9);
});

test('the shown hand drags the canvas, then spreads it, and leaves the depth as it found it', () => {
  const view = { w: 390, h: 700 };
  const start = teachFrame(0, view);
  assert.deepEqual(start.pan, { x: -0, y: -0 });
  assert.equal(start.zoom, 1);
  // One point, pressing, while the canvas is dragged left.
  const drag = teachFrame(1200, view);
  assert.equal(drag.dots.length, 1);
  assert.equal(drag.dots[0].down, true);
  assert.ok(drag.pan.x < -20);
  // Let go: it coasts a little further on its own.
  assert.ok(teachFrame(2400, view).pan.x < teachFrame(1700, view).pan.x);
  // Two points spreading: the canvas comes closer.
  const spread = teachFrame(3900, view);
  assert.equal(spread.dots.length, 2);
  assert.ok(spread.zoom > 1.3);
  assert.ok(Math.abs(spread.dots[0].x - spread.dots[1].x) > Math.abs(teachFrame(2950, view).dots[0].x - teachFrame(2950, view).dots[1].x));
  const end = teachFrame(TEACH_MS, view);
  assert.equal(end.done, true);
  assert.equal(end.dots.length, 0);
  assert.ok(Math.abs(end.zoom - 1) < 1e-9);
  // Every point stays inside the canvas.
  for (let t = 0; t <= TEACH_MS; t += 100) {
    for (const d of teachFrame(t, view).dots) {
      assert.ok(d.x > 0 && d.x < view.w && d.y > 0 && d.y < view.h);
    }
  }
});
