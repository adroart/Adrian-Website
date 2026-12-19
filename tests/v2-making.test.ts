import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { STORIES } from '../data/generatedStories';
import { existsSync } from 'node:fs';

import { FULL_ARCHIVE } from '../data/mockData';
import { activeStation, CHAPTERS, makingFor, MAKING_LEAD, processFor, STAGES, STATIONS } from '../data/v2/making';
import { togetherClosing } from '../components/v2/making/PieceForming';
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

  it('the layers stand apart at the start of the gluing and are together before its end', () => {
    // Apart as the step arrives, closing slowly with its own scroll, home just before it ends (P38).
    assert.equal(togetherClosing({ in: 0, hold: 0 }), 0);
    assert.ok(togetherClosing({ in: 1, hold: 0 }) < 0.2);
    assert.ok(togetherClosing({ in: 1, hold: 0.4 }) > 0.3 && togetherClosing({ in: 1, hold: 0.4 }) < 0.7);
    assert.equal(togetherClosing({ in: 1, hold: 0.9 }), 1);
    assert.equal(togetherClosing(undefined), 1);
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
