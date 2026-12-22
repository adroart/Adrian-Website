import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { between, clampView, isWhole, MAX_SCALE, panBy, presetView, transformFor, WHOLE, zoomAbout } from '../components/v2/piece/artZoom';
import { CROPS, DETAIL_SCALE } from '../components/v2/piece/CloseUps';
import { followerPhase } from '../components/v2/piece/PieceFollower';
import { DETAIL_SOURCES } from '../data/v2/detailSources';
import { CUTOUTS } from '../data/v2/cutouts';

const near = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} is not ${b}`);

describe('Looking closer at a piece (Adrian, 19 December 2026: the glitches zooming into the details)', () => {
  it('never shows an empty band at an edge, and never goes past the closest view', () => {
    const v = clampView({ s: 3, cx: -1, cy: 2 });
    near(v.cx, 1 / 6);
    near(v.cy, 1 - 1 / 6);
    assert.equal(clampView({ s: 40, cx: 0.5, cy: 0.5 }).s, MAX_SCALE);
    assert.deepEqual(clampView({ s: 0.3, cx: 0.1, cy: 0.9 }), WHOLE);
  });

  it('keeps the part under the hand under the hand as it zooms', () => {
    const start = { s: 2, cx: 0.4, cy: 0.6 };
    const u = 0.7;
    const w = 0.3;
    const under = (v: typeof start) => [v.cx + (u - 0.5) / v.s, v.cy + (w - 0.5) / v.s];
    const next = zoomAbout(start, 1.5, u, w);
    near(under(next)[0], under(start)[0]);
    near(under(next)[1], under(start)[1]);
  });

  it('a close-up tile lands on the very part its tile shows', () => {
    for (const at of CROPS) {
      const v = presetView(at, DETAIL_SCALE);
      const [px, py] = at.split(' ').map((p) => parseFloat(p) / 100);
      // The tile is a background at `at` and the same scale: its middle is p(1 - 1/s) + 1/(2s).
      near(v.cx, px * (1 - 1 / DETAIL_SCALE) + 1 / (2 * DETAIL_SCALE));
      near(v.cy, py * (1 - 1 / DETAIL_SCALE) + 1 / (2 * DETAIL_SCALE));
    }
  });

  it('moves in and out in one direction, never swinging out on the way (R25)', () => {
    const a = WHOLE;
    const b = presetView(CROPS[0], DETAIL_SCALE);
    let last = a.s;
    for (let i = 1; i <= 20; i += 1) {
      const s = between(a, b, i / 20).s;
      assert.ok(s >= last, `the scale turned back at ${i}`);
      last = s;
    }
    near(between(a, b, 1).s, b.s);
    near(between(b, a, 1).cx, 0.5);
  });

  it('a drag moves the picture with the hand and stops at its edges', () => {
    const v = { s: 4, cx: 0.5, cy: 0.5 };
    near(panBy(v, 0.1, 0).cx, 0.5 - 0.1 / 4);
    assert.equal(panBy(v, 10, 0).cx, 1 / 8);
    assert.ok(isWhole(panBy(WHOLE, 0.3, 0.3)));
  });

  it('writes one transform that puts the chosen point in the middle of the frame', () => {
    const t = transformFor({ s: 2, cx: 0.25, cy: 0.75 }, 400, 600);
    // 400/2 - 0.25*400*2 = 0 ; 600/2 - 0.75*600*2 = -600
    assert.match(t, /translate3d\(0\.00px, -600\.00px, 0\) scale\(2\.0000\)/);
  });
});

describe('The art stays itself while it is being looked at', () => {
  it('does not hand over to the follower while its foot is still low on a short screen', () => {
    // A laptop window: the art's foot rests at half the screen height. Before, it was already dimmed.
    assert.equal(followerPhase(0.5, 2, 0).away, 0);
    assert.equal(followerPhase(0.3, 2, 0).away, 0);
    assert.ok(followerPhase(0.1, 2, 0).away > 0);
  });
});

describe('Sharp details: where each cut-out sits in its photograph', () => {
  it('every box is a real cut-out, inside its photograph', () => {
    const ids = Object.keys(DETAIL_SOURCES);
    assert.ok(ids.length > 100, `only ${ids.length} pieces have a sharp photograph`);
    for (const [id, [x, y, w, h]] of Object.entries(DETAIL_SOURCES)) {
      assert.ok(CUTOUTS[id], `${id} has no cut-out`);
      assert.ok(x >= -0.01 && y >= -0.01 && w > 0.3 && h > 0.3, `${id} box ${[x, y, w, h]}`);
      assert.ok(x + w <= 1.01 && y + h <= 1.01, `${id} box runs past its photograph`);
    }
  });
});
