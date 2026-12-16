import assert from 'node:assert/strict';
import { describe, it, test } from 'node:test';

import { arrangeGrid, CELL, GROUND, sortItems, UNIT } from '../components/v2/collection/gridField';
import { canvasBox, PX_PER_CM, realSize, SIGNATURE_BOOST } from '../components/v2/collection/canvasSize';
import { FULL_ARCHIVE } from '../data/mockData';
import { ARRIVAL_MS, arrivalWait, cellsAcross, depthOf, easeScale, fitScale, furthestScale, holdIn, MAX_SCALE, MIN_SCALE, pageArtScale, restView, scaleAt, TEACH_MS, teachFrame } from '../components/v2/collection/wanderView';

const FIELD = { w: 17 * CELL, h: 11 * CELL };

test('the resting view cuts works with both side edges, on a phone and a desk', () => {
  for (const w of [390, 820, 1440, 2300]) {
    const view = restView({ w, h: 800 }, FIELD);
    const across = w / (CELL * view.scale);
    // Never a whole number of cells: something is always running off the edge.
    assert.ok(Math.abs(across - Math.round(across)) > 0.15, `${w}: ${across}`);
    assert.equal(across.toFixed(2), Math.max(cellsAcross(w), w / CELL).toFixed(2));
    // The work in the middle of the grid sits dead centre.
    assert.equal(view.x, 8.5 * CELL);
    assert.equal(view.y, 5.5 * CELL);
  }
});

test('a regathered grid keeps the depth the visitor chose', () => {
  assert.equal(restView({ w: 1440, h: 900 }, FIELD, 1.25).scale, 1.25);
  // A few works: still centred on one of them.
  assert.deepEqual(restView({ w: 1440, h: 900 }, { w: 3 * CELL, h: 2 * CELL }, 1), { scale: 1, x: 1.5 * CELL, y: 0.5 * CELL });
});

test('every work once: the furthest view is just past all of them, and the camera stays over the grid', () => {
  const view = { w: 1440, h: 900 };
  const all = fitScale(view, FIELD);
  assert.ok(FIELD.w * all <= view.w && FIELD.h * all <= view.h, 'the whole grid fits');
  assert.ok(furthestScale(view, FIELD) < all && furthestScale(view, FIELD) > all * 0.8);
  assert.deepEqual(holdIn({ x: -400, y: 99999, scale: 1 }, FIELD), { x: 0, y: FIELD.h, scale: 1 });
  const inside = { x: 500, y: 500, scale: 1 };
  assert.equal(holdIn(inside, FIELD), inside);
});

test('a zoom glides: most of the way each moment, never past, and it settles exactly', () => {
  let s = 0.5;
  const seen: number[] = [];
  for (let i = 0; i < 120; i += 1) {
    s = easeScale(s, 2, 16);
    seen.push(s);
  }
  assert.ok(seen[0] > 0.5 && seen[0] < 0.7, 'the first frame is a small step, not a jump');
  assert.ok(seen.every((v, i) => v <= 2 && (i === 0 || v >= seen[i - 1])));
  assert.equal(s, 2);
  assert.equal(easeScale(2, 0.5, 5000), 0.5);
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

test('arrival loads from the middle outward: the centre at once, each ring a beat later, and no wait once it is over', () => {
  assert.equal(arrivalWait(0, 0), 0);
  assert.equal(arrivalWait(CELL * 0.5, 0), 0);
  const rings = [1, 2, 3, 5].map((n) => arrivalWait(CELL * n, 0));
  assert.ok(rings.every((w, i) => w > 0 && (i === 0 || w > rings[i - 1])), String(rings));
  assert.ok(arrivalWait(CELL * 99, 0) <= ARRIVAL_MS);
  // Time already passed counts against the wait.
  assert.equal(arrivalWait(CELL * 2, 300), arrivalWait(CELL * 2, 0) - 300);
  // A work met later, while wandering, is asked for at once.
  assert.equal(arrivalWait(CELL * 6, ARRIVAL_MS), 0);
});

describe('the grid gives each work the room its real size needs and can order by price (A37, A38, A42)', () => {
  const items = [
    { id: 'a', group: 'g', title: 'A', cm: 60, price: 900 },
    { id: 'b', group: 'g', title: 'B', cm: 60, price: null },
    { id: 'big', group: 'g', title: 'C', cm: 206, price: 300, box: { w: 1030, h: 485 } },
    { id: 'd', group: 'g', title: 'D', cm: 60, price: 500 },
    { id: 'e', group: 'g', title: 'E', cm: 60 },
  ];

  it('a wide work takes a wide block of units and nothing shares it', () => {
    const { cells } = arrangeGrid(items, 'title');
    const big = cells.find((c) => c.id === 'big')!;
    assert.equal(big.w, 1030);
    assert.equal(big.h, 485);
    assert.equal(big.spanW, Math.ceil((1030 + GROUND) / UNIT));
    assert.equal(big.spanH, Math.ceil((485 + GROUND) / UNIT));
    assert.ok(big.spanW > big.spanH);
    const edges = (c: (typeof cells)[number]) => ({ l: c.x - (c.spanW * UNIT) / 2, r: c.x + (c.spanW * UNIT) / 2, t: c.y - (c.spanH * UNIT) / 2, b: c.y + (c.spanH * UNIT) / 2 });
    for (const a of cells) {
      for (const b of cells) {
        if (a.id >= b.id) continue;
        const p = edges(a);
        const q = edges(b);
        assert.equal(p.l < q.r && q.l < p.r && p.t < q.b && q.t < p.b, false, `${a.id} and ${b.id} share ground`);
      }
    }
  });

  it('every work fits inside its units with clear ground around it', () => {
    for (const c of arrangeGrid(items, 'title').cells) {
      assert.ok(c.w + GROUND <= c.spanW * UNIT, c.id);
      assert.ok(c.h + GROUND <= c.spanH * UNIT, c.id);
    }
  });

  it('price order runs lowest first, with unpriced works last', () => {
    assert.deepEqual(sortItems(items, 'price').map((i) => i.id), ['big', 'd', 'a', 'b', 'e']);
  });
});

describe('works stand at their real size on one scale (A42)', () => {
  const byId = (id: string) => FULL_ARCHIVE.find((a) => a.id === id)!;

  it('reads inches as well as centimetres', () => {
    assert.deepEqual(realSize(byId('SIG-106')), { widthCm: 206, heightCm: 97 });
    assert.deepEqual(realSize(byId('SIG-107')), { widthCm: 76, heightCm: 119 });
  });

  it('a wide signature piece stands far wider than a 58 cm one, and wider than it is high', () => {
    const wide = canvasBox(byId('SIG-106'));
    const small = canvasBox(byId('SIG-102'));
    assert.ok(wide.w > wide.h * 2);
    assert.ok(wide.w > small.w * 3);
  });

  it('two works of the same kind keep their real proportion to each other', () => {
    const a = canvasBox({ id: 'x', series: 'Mandala', dimensions: '30 cm', category: 'Multidimensional Art' });
    const b = canvasBox({ id: 'y', series: 'Mandala', dimensions: '90 cm', category: 'Multidimensional Art' });
    assert.equal(b.w, a.w * 3);
    assert.equal(a.w, 30 * PX_PER_CM);
  });

  it('a signature piece stands larger than another work of the same size', () => {
    const plain = canvasBox({ id: 'x', series: 'Mandala', dimensions: '58 cm', category: 'Multidimensional Art' });
    const sig = canvasBox({ id: 'y', series: 'Mandala', dimensions: '58 cm', category: 'Multidimensional Art', isSignaturePiece: true });
    assert.equal(sig.w, Math.round(plain.w * SIGNATURE_BOOST));
  });
});

test('a piece opens when its tile is the size the art has on its page (R25)', () => {
  const view = { w: 1440, h: 800 };
  // A tall work is held by the height: 74% of the view.
  assert.equal(pageArtScale(view, { w: 400, h: 1000 }), (800 * 0.74) / 1000);
  // A wide work is held by the page's middle column.
  assert.equal(pageArtScale(view, { w: 1500, h: 700 }), (1440 * 0.42) / 1500);
  // On a phone the column is nearly the whole width.
  assert.equal(pageArtScale({ w: 390, h: 780 }, { w: 1500, h: 700 }), (390 - 72) / 1500);
});
