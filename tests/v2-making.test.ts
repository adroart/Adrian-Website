import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { STORIES } from '../data/generatedStories';
import { existsSync } from 'node:fs';

import { FULL_ARCHIVE } from '../data/mockData';
import { activeStation, CHAPTERS, makingFor, MAKING_LAYERS, MAKING_LEAD, processFor, STAGES, STATIONS } from '../data/v2/making';
import { cutAt, planCuts, TRACE_SHARE } from '../components/v2/making/CutTrace';
import { nowFor } from '../components/v2/making/MakingScroll';
import { cuttingAt, layersApart, paintingAt, sheetAt } from '../components/v2/making/PieceForming';
import { traceOutline } from '../utils/v2/outline';
import { paletteFrom } from '../utils/v2/palette';

describe('v2 Coming into form (backlog 2I)', () => {
  it('has one station per stage, in order', () => {
    assert.deepEqual(STATIONS.map((s) => s.stage), [...STAGES]);
  });

  it('quotes Adrian word for word from the writing it names', () => {
    for (const { line, source } of [...STATIONS, MAKING_LEAD]) {
      if (source === 'adrian') continue;
      const story = STORIES.find((s) => s.slug === source);
      assert.ok(story, `no story ${source}`);
      assert.ok([story!.excerpt, ...story!.content].join(' ').includes(line), `"${line}" is not in ${source}`);
      assert.doesNotMatch(line, /[–—]/);
    }
  });

  it('follows the most visible station, and holds still when none is', () => {
    assert.equal(activeStation([0, 0.2, 0.9, 0.1, 0]), 2);
    assert.equal(activeStation([0, 0.5, 0.5, 0, 0]), 2, 'ties go forward');
    assert.equal(activeStation([0, 0, 0, 0, 0], 3), 3);
  });

  it('shows real studio film at the stations, never a computer picture (P27)', () => {
    for (const st of STATIONS) assert.notEqual(st.media?.kind, 'render', st.stage);
    for (const film of Object.values(CHAPTERS)) {
      assert.ok(existsSync(`public${film.src}`), film.src);
      assert.ok(existsSync(`public${film.poster}`), film.poster);
      assert.match(film.label, /studio|finished/);
    }
  });
});

describe('how one piece is made (P24, P28, P30)', () => {
  const keys = (material: string | undefined, category = 'Multidimensional Art', id?: string) => makingFor({ material, category, id }).map((s) => s.key);

  it("walks Adrian's order: sketch, cutting, painting, the layers glued, crystals, the wall", () => {
    const steps = makingFor({ material: 'Laser Cut Wood, Acrylic, Gemstones', category: 'Multidimensional Art' });
    assert.deepEqual(steps.map((s) => s.name), ['The sketch', 'The cutting', 'The painting', 'The layers, glued together', 'The crystals', 'On the wall']);
    assert.deepEqual(steps.map((s) => s.material), [undefined, 'Laser Cut Wood', 'Acrylic', undefined, 'Gemstones', undefined]);
  });

  it('only claims what the piece is made of', () => {
    assert.deepEqual(keys('Laser Cut Wood, Acrylic'), ['sketch', 'cutting', 'painting', 'assembling', 'wall']);
    assert.deepEqual(keys('Laser Cut Wood'), ['sketch', 'cutting', 'assembling', 'wall']);
    // An engraving is not a multi-layer cut: no stain, paint, crystals or layers to glue.
    assert.deepEqual(keys('Laser Etched Wood'), ['sketch', 'engraving', 'wall']);
    assert.deepEqual(keys('Laser Cut Wood', 'Objects'), ['sketch', 'cutting', 'assembling', 'finished']);
  });

  it('walks the full order when the material is not on record', () => {
    const full = ['sketch', 'cutting', 'painting', 'assembling', 'crystals', 'wall'];
    assert.deepEqual(keys(undefined), full);
    assert.deepEqual(keys('Mixed Media'), full);
  });

  it('brings the layers together on the piece itself, with no roll beside it, then sets the stones (P36)', () => {
    const steps = makingFor({ id: 'SIG-105', material: 'Laser Cut Wood, Acrylic, Gemstones', category: 'Multidimensional Art' });
    const glue = steps.find((s) => s.key === 'assembling')!;
    assert.equal(glue.together, true);
    assert.equal(glue.film, undefined);
    assert.equal(steps.find((s) => s.key === 'crystals')!.film, CHAPTERS.gluing);
  });

  it('walks his whole order on the process page, whatever the shown piece carries', () => {
    assert.deepEqual(processFor({ id: 'SIG-105', category: 'Multidimensional Art' }).map((s) => s.key), ['sketch', 'cutting', 'painting', 'assembling', 'crystals', 'wall']);
  });

  it('the painted stack parts, rests apart, then seats and is home before the step ends', () => {
    // One piece the whole way (P39), paced (P43, P44): closed at the start, apart by the middle, home before the end.
    assert.equal(layersApart({ in: 0, hold: 0 }), 0);
    assert.ok(layersApart({ in: 1, hold: 0 }) < 0.3);
    assert.ok(layersApart({ in: 1, hold: 0.15 }) > 0.2 && layersApart({ in: 1, hold: 0.15 }) < 0.85);
    assert.equal(layersApart({ in: 1, hold: 0.45 }), 1);
    assert.ok(layersApart({ in: 1, hold: 0.75 }) > 0.15 && layersApart({ in: 1, hold: 0.75 }) < 0.85);
    assert.equal(layersApart({ in: 1, hold: 0.96 }), 0);
    assert.equal(layersApart(undefined), 0);
  });

  it('the whole piece stands in bare wood first, then each sheet is painted in turn', () => {
    // At the start of the painting only the first sheet is there, bare.
    assert.deepEqual(sheetAt(0, 0), { land: 1, paint: 0 });
    for (let place = 1; place <= 5; place += 1) assert.deepEqual(sheetAt(0, place), { land: 0, paint: 0 });
    // By a fifth of the way every sheet stands in bare wood, and nothing is painted yet but the first begins.
    for (let place = 0; place <= 5; place += 1) assert.equal(sheetAt(0.15, place).land, 1);
    for (let place = 0; place <= 5; place += 1) assert.equal(sheetAt(0.15, place).paint, 0);
    // Sheets join in order, and none is painted before it has landed.
    for (let q = 0; q <= 1; q += 0.05) {
      for (let place = 1; place <= 5; place += 1) {
        const now = sheetAt(q, place);
        if (now.paint > 0) assert.equal(now.land, 1);
        if (place > 1) assert.ok(sheetAt(q, place - 1).land >= now.land);
      }
    }
    // At the end every sheet is there and painted.
    for (let place = 0; place <= 5; place += 1) assert.deepEqual(sheetAt(1, place), { land: 1, paint: 1 });
    assert.equal(paintingAt({ in: 0, hold: 0 }), 0);
    assert.equal(paintingAt({ in: 1, hold: 1 }), 1);
  });

  it('the laser traces each opening and its cut-out drops only once the line is closed', () => {
    // P42: trace the edge, then the piece drops away. Longer edges take longer; one opening after another.
    const plan = planCuts([100, 300, 100]);
    assert.equal(plan.windows[0].start, 0);
    assert.ok(Math.abs(plan.windows[2].end - TRACE_SHARE) < 1e-9);
    assert.ok(plan.windows[1].end - plan.windows[1].start > plan.windows[0].end - plan.windows[0].start);
    assert.equal(plan.windows[1].start, plan.windows[0].end);
    const w = plan.windows[1];
    const mid = cutAt((w.start + w.end) / 2, w);
    assert.ok(mid.traced > 0.4 && mid.traced < 0.6);
    assert.equal(mid.dropped, 0);
    const after = cutAt(w.end + 0.02, w);
    assert.equal(after.traced, 1);
    assert.ok(after.dropped > 0 && after.dropped < 1);
    assert.deepEqual(cutAt(1, plan.windows[2]), { traced: 1, dropped: 1 });
    assert.equal(cuttingAt({ in: 1, hold: 0 }), 0);
    assert.ok(cuttingAt({ in: 1, hold: 0.5 }) > 0.4 && cuttingAt({ in: 1, hold: 0.5 }) < 0.8);
    assert.equal(cuttingAt({ in: 1, hold: 0.97 }), 1);
    assert.equal(MAKING_LAYERS['SIG-105'].first, 6);
  });

  it('gives every piece in the catalogue a making, and never puts words in his mouth', () => {
    for (const art of FULL_ARCHIVE) {
      const steps = makingFor(art);
      assert.ok(steps.length >= 3, art.id);
      assert.equal(steps[0].key, 'sketch');
      for (const s of steps) if (s.line) assert.ok(STATIONS.some((st) => st.line === s.line), `${art.id} ${s.key}`);
    }
  });

  it('reads the colours of a photograph, leaving out its dark ground', () => {
    const px: number[] = [];
    const add = (r: number, g: number, b: number, n: number) => { for (let i = 0; i < n; i += 1) px.push(r, g, b, 255); };
    add(8, 6, 5, 500);
    add(200, 60, 40, 300);
    add(204, 62, 44, 50);
    add(40, 90, 200, 100);
    assert.deepEqual(paletteFrom(px), ['#c93c29', '#285ac8']);
  });

  it('traces the outline of a piece from its photograph: a line at the edge, nothing on flat ground (P29)', () => {
    const w = 8;
    const h = 8;
    const px = new Uint8ClampedArray(w * h * 4);
    // A bright square on a transparent ground, as a cut-out is.
    for (let y = 2; y < 6; y += 1) for (let x = 2; x < 6; x += 1) px.set([220, 180, 120, 255], (y * w + x) * 4);
    const edge = traceOutline(px, w, h);
    assert.equal(edge[0], 0, 'flat ground');
    assert.equal(edge[3 * w + 3] + edge[4 * w + 4], 0, 'flat inside');
    assert.ok(edge[2 * w + 3] > 200, 'the top edge is a line');
    assert.ok(edge[3 * w + 5] > 200, 'the side edge is a line');
  });

  it('names what each step waits for', () => {
    const steps = makingFor({ material: 'Laser Cut Wood, Acrylic, Gemstones', category: 'Multidimensional Art' });
    assert.deepEqual(steps.map((s) => s.waitsFor), ['C51', 'C43', 'C45', 'C46', 'C47', 'C48']);
    assert.equal(makingFor({ material: 'Laser Etched Wood', category: 'Multidimensional Art' })[1].waitsFor, 'C44');
  });
});

it('P45: the figure beside the piece reads the same scroll as the piece', () => {
  assert.equal(nowFor('cutting', { in: 1, hold: 0 }, 6, 9)?.figure, '0%');
  assert.equal(nowFor('cutting', { in: 1, hold: 1 }, 6, 9)?.figure, '100%');
  assert.equal(nowFor('painting', { in: 0, hold: 0 }, 6, 9)?.figure, '0 / 6');
  assert.equal(nowFor('painting', { in: 1, hold: 1 }, 6, 9)?.figure, '6 / 6');
  assert.equal(nowFor('crystals', { in: 1, hold: 1 }, 6, 9)?.figure, '9 / 9');
  assert.equal(nowFor('sketch', { in: 1, hold: 1 }, 6, 9), null);
});
