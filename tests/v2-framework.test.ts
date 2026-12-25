/**
 * Version 2 framework guards that do not need a browser
 * (todo/plans/rebuild/framework/structure.md, Tests that guard the framework).
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { FULL_ARCHIVE } from '../data/mockData.ts';
import { buildHang, spacingViolations, SPACING } from '../data/v2/hang.ts';
import { EXPERIENCES, HERO_WORK_IDS, hasApprovedLayers, OPENING_WORK, physicalFor } from '../data/v2/experience.ts';
import { BUILT_SPACES, hallForCm, hangHalls, openHalls, PROPOSED_WORK_IDS } from '../data/v2/halls.ts';
import { groupOf, readFilters, readView } from '../components/v2/collection/filters.ts';
import { largestCm } from '../components/v2/workDisplay.ts';
import { layerOffsets } from '../components/v2/piece/dissection/offsets.ts';
import { randomLayers } from '../components/v2/piece/dissection/randomLayers.ts';
import { project } from '../components/v2/foundation/projection.ts';
import { placementSentence } from '../components/v2/foundation/useAtlasField.ts';
import { isV2Path, wearsV2Bar } from '../components/v2/foundation/v2Paths.ts';
import { CREATION_ITEMS } from '../components/v2/foundation/creationList.ts';
import { COMMISSION, NAV, STUDIO } from '../components/v2/foundation/V2Layout.tsx';
import { HONEST_KINDS } from '../components/v2/foundation/HonestLabel.tsx';
import { LIGHT_MODES, lightModesFor, parseLight } from '../components/v2/piece/light/lightModes.ts';
import { parseView, viewWords } from '../components/v2/piece/views.ts';
import { layerCaption, step, stillFor, stops } from '../components/v2/piece/dissection/moments.ts';
import { STAGES } from '../data/v2/making.ts';

const root = new URL('..', import.meta.url).pathname;

function filesUnder(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...filesUnder(path));
    else if (/\.(ts|tsx)$/.test(name)) out.push(path);
  }
  return out;
}

const V2_FILES = [...filesUnder(join(root, 'components/v2')), ...filesUnder(join(root, 'data/v2'))];

describe('v2 hero pieces (data/v2/experience.ts)', () => {
  it('names the five hero pieces from the framework, all in the catalogue', () => {
    assert.deepEqual(HERO_WORK_IDS, ['UL-102', 'LC-100', 'MAN-004', 'SIG-107', 'UL-100']);
    for (const id of [...HERO_WORK_IDS, OPENING_WORK, ...PROPOSED_WORK_IDS]) {
      assert.ok(FULL_ARCHIVE.some((a) => a.id === id), `${id} is not in data/mockData.ts`);
    }
  });

  it('holds facts only: no layer stack, light set, close-up or story yet', () => {
    for (const exp of EXPERIENCES) {
      assert.equal(exp.layers, undefined, exp.workId);
      assert.equal(exp.light, undefined, exp.workId);
      assert.equal(exp.closeups, undefined, exp.workId);
      assert.equal(hasApprovedLayers(exp), false);
    }
  });

  it('agrees with the catalogue sizes it repeats', () => {
    for (const exp of EXPERIENCES) {
      const art = FULL_ARCHIVE.find((a) => a.id === exp.workId)!;
      for (const size of Object.keys(exp.physical ?? {})) {
        const sizes = (art.sizeVariants ?? art.madeToOrderSizes ?? []).map((v) => v.size);
        if (sizes.length) assert.ok(sizes.includes(size), `${exp.workId} has no catalogue size ${size}`);
      }
    }
  });

  it('reads true sizes for the room, the hall and the rule', () => {
    const byId = (id: string) => FULL_ARCHIVE.find((a) => a.id === id)!;
    assert.deepEqual(physicalFor(byId('UL-102'), '90 cm'), { widthCm: 90, heightCm: 90, measured: true });
    assert.deepEqual(physicalFor(byId('UL-102'), '29 cm'), { widthCm: 29, heightCm: 29, measured: true });
    assert.deepEqual(physicalFor(byId('SIG-107'), 'one size'), { widthCm: 76, heightCm: 119, measured: false });
    assert.deepEqual(physicalFor(byId('LC-100'), 'one size'), { widthCm: 30, heightCm: 30, measured: false });
  });
});

describe('Wander spacing (data/v2/hang.ts)', () => {
  const works = FULL_ARCHIVE.filter((a) => a.coverImage);
  const hang = buildHang(works.map((a) => ({ id: a.id, group: groupOf(a), cm: largestCm(a) })));

  it('hangs every work with a photograph exactly once', () => {
    assert.equal(hang.spots.length, works.length);
    assert.equal(new Set(hang.spots.map((s) => s.id)).size, works.length);
  });

  it(`never puts two works closer than ${SPACING} times the larger width`, () => {
    assert.deepEqual(spacingViolations(hang.spots), []);
  });

  it('is the same on every visit', () => {
    const again = buildHang(works.map((a) => ({ id: a.id, group: groupOf(a), cm: largestCm(a) })));
    assert.deepEqual(again.spots, hang.spots);
  });

  it('catches a hang that breaks the rule', () => {
    assert.equal(spacingViolations([{ id: 'a', group: 'g', x: 0, y: 0, w: 200 }, { id: 'b', group: 'g', x: 400, y: 0, w: 100 }]).length, 1);
  });
});

describe('Dissection placeholder', () => {
  it('makes five to seven named layers, the same for the same piece', () => {
    const counts = new Set<number>();
    for (const art of FULL_ARCHIVE.slice(0, 60)) {
      const set = randomLayers(art.id);
      counts.add(set.layers.length);
      assert.ok(set.layers.length >= 5 && set.layers.length <= 7);
      assert.equal(set.placeholder, true);
      assert.equal(set.layers[0].name, 'Back board');
      assert.ok(set.layers.every((l) => l.svgPath && /^M/.test(l.svgPath) && l.thicknessMm > 0));
      assert.deepEqual(randomLayers(art.id), set);
    }
    assert.ok(counts.size > 1, 'every piece got the same number of layers');
  });

  it('pulls the layers apart as the spread grows, and closes them again', () => {
    const t = [6, 3, 3, 3, 3];
    const closed = layerOffsets(t, 0, 300);
    const half = layerOffsets(t, 0.5, 300);
    const open = layerOffsets(t, 1, 300);
    assert.deepEqual(closed.rotateX, 0);
    assert.equal(open.rotateX, 12);
    assert.equal(open.rotateY, -28);
    for (let i = 1; i < t.length; i += 1) {
      assert.ok(open.z[i] > half.z[i] && half.z[i] > closed.z[i]);
      assert.ok(open.z[i] > open.z[i - 1]);
    }
    assert.ok(Math.abs(open.z[t.length - 1] - open.z[0] - 360) < 10, 'fully parted is about 1.2 times the stage');
    assert.deepEqual(layerOffsets(t, 0, 300), closed);
  });
});

describe('v2 routes and isolation', () => {
  const on = { enabled: true, atlas: true };
  it('draws the v2 shell only on v2 rooms', () => {
    for (const p of ['/', '/creations', '/creations/doorways-of-the-unknown-48', '/creations/doorways-of-the-unknown-48/garden', '/creations/doorways-of-the-unknown-48/begin', '/room/bodi', '/gallery', '/gallery/cabinet', '/gallery/built', '/making', '/making/x', '/commission', '/commission/spaces', '/about', '/atlas']) {
      assert.equal(isV2Path(p, on), true, p);
    }
    for (const p of ['/works/UL-102', '/viewing/abc', '/account', '/account/orders', '/qr', '/collector', '/invoice/x', '/admin', '/writings', '/inquire', '/oracle', '/creations/multidimensional-art', '/creations/multidimensional-art/universal-language', '/creations/illuminated-works']) {
      assert.equal(isV2Path(p, on), false, p);
    }
    assert.equal(isV2Path('/atlas', { enabled: true, atlas: false }), false, 'livingLegacy keeps /atlas');
    assert.equal(isV2Path('/', { enabled: false, atlas: true }), false, 'flag off');
  });
  it('older public pages wear the v2 bar; the caretaker house and the studio never do (journeys J1, ruling R7)', () => {
    for (const p of ['/writings', '/writings/x', '/inquire', '/privacy', '/terms', '/oracle', '/poetry', '/creations/multidimensional-art/universal-language', '/creations/illuminated-works', '/no-such-page']) {
      assert.equal(wearsV2Bar(p, on), true, p);
    }
    for (const p of ['/', '/creations', '/atlas', '/works/UL-102', '/viewing/abc', '/account', '/account/orders', '/qr', '/collector', '/door', '/invoice/x', '/admin', '/admin/door', '/welcome', '/keystatic']) {
      assert.equal(wearsV2Bar(p, on), false, p);
    }
    assert.equal(wearsV2Bar('/atlas', { enabled: true, atlas: false }), false, 'the collector field keeps its own room');
    assert.equal(wearsV2Bar('/writings', { enabled: false, atlas: true }), false, 'flag off');
  });

  it('leaves the collector wording untouched', () => {
    const hash = createHash('sha256').update(readFileSync(join(root, 'components/collector/copy.ts'))).digest('hex');
    // 19 December 2026: the garden's questions now come from his own words
    // (utils/gardenQuestions.ts), the dream's prompt first. Adrian asked for
    // it: "All of your garden questions do not seem correct."
    // 23 December 2026: "caretaker" became "keeper" (rulings G64), nothing else.
    // 23 December 2026, main merged in: the declined passing lines he locked on
    // 16 December ("Yes to all"), and the August "What travels with it" body.
    // 25 December 2026: three lines no longer offer to widen a city to the
    // region (ruling A2, city only). His other words in them are unchanged.
    assert.equal(hash, '5cfc118acfd5dcfb53d16c0e6c5d15d86ca69454db80cc5392a75989381ec05a', 'components/collector/copy.ts changed');
  });

  // Adrian, 18 December (G52): v2 borrows his caretaker screens; only three.js stays fenced.
  it('keeps three.js inside the 3D runtime folder', () => {
    for (const file of V2_FILES) {
      const text = readFileSync(file, 'utf8');
      if (!file.includes('/components/v2/three/')) assert.doesNotMatch(text, /from ['"]three['"]|@react-three/, file);
    }
  });
});

describe('v2 copy rules (CLAUDE.md)', () => {
  it('has no em or en dash, and never the banned two word phrase', () => {
    for (const file of V2_FILES) {
      const text = readFileSync(file, 'utf8');
      assert.doesNotMatch(text, /[–—]/, `${file} has an em or en dash`);
      assert.doesNotMatch(text, /wall\s+art/i, file);
    }
  });

  it('never says oracle in the v2 rooms', () => {
    // about.ts is Adrian's biography (it lists his oracle cards), commission/doors.ts keeps the live inquiry page's
    // "Past commissions include" line word for word, and v2Paths.ts names an old URL; none is an art series page.
    for (const file of V2_FILES.filter((f) => !f.endsWith('data/v2/about.ts') && !f.endsWith('commission/doors.ts') && !f.endsWith('foundation/v2Paths.ts'))) {
      assert.doesNotMatch(readFileSync(file, 'utf8'), /oracle/i, file);
    }
  });
});

describe('Collection URL', () => {
  const p = (q: string) => new URLSearchParams(q);
  it('opens Wander from the menu and See all for any filter or old link', () => {
    assert.equal(readView(p('')), 'wander');
    assert.equal(readView(p('view=wander')), 'wander');
    assert.equal(readView(p('view=all')), 'all');
    assert.equal(readView(p('view=archive&available=1')), 'all');
    assert.equal(readView(p('category=Jewelry')), 'all');
    assert.equal(readView(p('available=1')), 'all');
    assert.deepEqual(readFilters(p('view=archive&available=1')), { available: true, series: null, size: null, light: false, category: null, q: '' });
    assert.equal(readFilters(p('size=huge')).size, null);
  });

  it('finds a piece by name, number or wood, every word counting, from a shared address', async () => {
    const { applyFilters } = await import('../components/v2/collection/filters.ts');
    const { FULL_ARCHIVE } = await import('../data/mockData.ts');
    assert.equal(readView(p('q=doorways')), 'all');
    const doorways = applyFilters(FULL_ARCHIVE, readFilters(p('q=Doorways')), null);
    assert.ok(doorways.some((a) => a.title.startsWith('Doorways Of The Unknown')));
    assert.ok(doorways.length < 5);
    const both = applyFilters(FULL_ARCHIVE, readFilters(p('q=doorways+48')), null);
    assert.deepEqual(both.map((a) => a.title), doorways.filter((a) => a.title.includes('48')).map((a) => a.title));
    assert.equal(applyFilters(FULL_ARCHIVE, readFilters(p('q=zzzz-nothing')), null).length, 0);
    assert.equal(applyFilters(FULL_ARCHIVE, readFilters(p('q=')), null).length, applyFilters(FULL_ARCHIVE, readFilters(p('')), null).length);
  });
});

describe('Globe', () => {
  it('puts the point under the view at the centre and hides the far side', () => {
    assert.deepEqual(project(-8.5, 115.3, { lat: -8.5, lng: 115.3 }), { x: 0, y: -0 });
    assert.equal(project(8.5, -64.7, { lat: -8.5, lng: 115.3 }), null);
  });

  it('says the true numbers, or nothing', () => {
    assert.equal(placementSentence(null), null);
    assert.equal(placementSentence([]), null);
    const at = (city: string) => ({ artworkId: 'UL-102', title: 't', series: null, city, country: 'X', lat: 0, lng: 0, markerSize: 1, glow: 0.6 });
    assert.equal(placementSentence([at('Lisbon')]), 'One work placed in one city.');
    assert.equal(placementSentence([at('Lisbon'), at('Lisbon'), at('Kyoto')]), '3 works placed in 2 cities.');
  });
});

describe('Names after the Mac plan (framework/README.md)', () => {
  it('has six menu words with Writings among them, Studio grouping three, Commission set apart', () => {
    assert.deepEqual(NAV.map((n) => n.label), ['Works', 'Spaces', 'Atlas', 'Writings']);
    assert.deepEqual(STUDIO.map((n) => [n.label, n.to]), [['Coming into form', '/making'], ['Writings', '/writings'], ['Adrian', '/about']]);
    assert.deepEqual([COMMISSION.label, COMMISSION.to], ['Commission', '/commission']);
  });

  it('names the five stages, ending at Lit', () => {
    assert.deepEqual([...STAGES], ['Drawn', 'Cut', 'Painted', 'Assembled', 'Lit']);
  });

  it('labels a picture with one of three words, and Placeholder on the preview', () => {
    assert.deepEqual(Object.values(HONEST_KINDS), ['Photograph', 'Render', 'Modelled room', 'Placeholder']);
  });

  it('follows the creation list titles, numbers unchanged', () => {
    const doc = readFileSync(join(root, 'todo/plans/rebuild/framework/creation-list.md'), 'utf8');
    const titles = Object.fromEntries([...doc.matchAll(/\*\*(C\d+) · ([^*]+?)\.?\*\*/g)].map((m) => [m[1], m[2]]));
    for (const [id, title] of Object.entries(CREATION_ITEMS)) assert.equal(title, titles[id], id);
    assert.equal(CREATION_ITEMS.C36, 'Drawing time lapse');
    assert.equal(CREATION_ITEMS.C37, 'Bench sound');
  });
});

describe('Light and views on the piece page', () => {
  it('reads Day, Evening and Lit, and the old values as Day', () => {
    assert.deepEqual(LIGHT_MODES.map((m) => m.value), ['day', 'evening', 'lit']);
    for (const old of ['morning', 'raking', 'gallery', null, 'nonsense']) assert.equal(parseLight(old), 'day', String(old));
    assert.equal(parseLight('evening'), 'evening');
    assert.equal(parseLight('lit'), 'lit');
  });

  it('shows Lit only for a work with a lit photograph', () => {
    assert.deepEqual(lightModesFor(false).map((m) => m.value), ['day', 'evening']);
    assert.deepEqual(lightModesFor(true).map((m) => m.value), ['day', 'evening', 'lit']);
  });

  it('shows a view word only when its photograph exists, and no row for Front alone', () => {
    assert.deepEqual(viewWords(undefined, false), []);
    assert.deepEqual(viewWords({ workId: 'x', views: { side: 's' } }, false).map((v) => v.value), ['front', 'side']);
    assert.deepEqual(viewWords(undefined, true).map((v) => v.value), ['front', 'side', 'close', 'scale', 'back']);
    assert.deepEqual(viewWords({ workId: 'x', views: { inUse: 'u' } }, false).map((v) => v.value), ['front', 'in-use']);
    const five = viewWords(undefined, true);
    assert.equal(parseView('close', five), 'close');
    assert.equal(parseView('worn', five), 'front');
    assert.equal(parseView(null, five), 'front');
  });
});

describe('The take-apart placeholder: moments, arrow keys, captions', () => {
  it('captions a layer in the "3 of 8" form', () => {
    assert.equal(layerCaption(2, 8, { name: 'Gold ring', material: 'Birch', thicknessMm: 3 }), '3 of 8 · Gold ring · Birch · 3 mm');
    assert.equal(layerCaption(0, 5, { name: 'Back board', thicknessMm: 6 }), '1 of 5 · Back board · 6 mm');
  });

  it('steps through the moments and then layer by layer, and back together', () => {
    const n = 4;
    const all = stops(n);
    assert.equal(all.length, 3 + n + 1);
    let s = all[0];
    const seen = [s];
    for (let i = 0; i < all.length - 1; i += 1) {
      s = step(s, n, 1);
      seen.push(s);
    }
    assert.deepEqual(seen, all);
    assert.deepEqual(step(all[0], n, -1), all[0]);
    assert.deepEqual(step({ spread: 100, active: 0 }, n, -1), { spread: 100, active: null });
    assert.deepEqual(step({ spread: 70, active: null }, n, 1), { spread: 100, active: null });
    assert.deepEqual(step({ spread: 70, active: null }, n, -1), { spread: 40, active: null });
  });

  it('has five stills for reduced motion', () => {
    assert.deepEqual(stillFor('together'), { spread: 0, active: null });
    assert.deepEqual(stillFor('open'), { spread: 100, active: null });
    assert.deepEqual(stillFor('forward', 1), { spread: 100, active: 1 });
    assert.deepEqual(stillFor('back'), { spread: 0, active: null });
  });
});

describe('Spaces: the halls', () => {
  it('splits works by size, and opens the Dark Room only with two lit works', () => {
    assert.equal(hallForCm(22), 'cabinet');
    assert.equal(hallForCm(40), 'cabinet');
    assert.equal(hallForCm(90), 'hall');
    assert.equal(hallForCm(119), 'nave');
    const one = hangHalls([{ id: 'a', cm: 22, lit: true }, { id: 'b', cm: 90, lit: false }]);
    assert.deepEqual(one['dark-room'], []);
    assert.deepEqual(openHalls(one), ['cabinet', 'hall']);
    const two = hangHalls([{ id: 'a', cm: 22, lit: true }, { id: 'b', cm: 90, lit: true }, { id: 'c', cm: 150, lit: false }]);
    assert.deepEqual(two, { cabinet: [], hall: [], nave: ['c'], 'dark-room': ['a', 'b'] });
  });

  it('keeps Built spaces hidden until one is documented', () => {
    assert.deepEqual(BUILT_SPACES, []);
  });
});

describe('Wander is endless (components/v2/collection/endlessField.ts)', async () => {
  const { coast, imageStep, nextInDirection, normalise, visibleCopies, zoomAbout } = await import('../components/v2/collection/endlessField.ts');
  const spots = [{ id: 'a', x: 100, y: 100, w: 100 }, { id: 'b', x: 600, y: 100, w: 100 }];
  const tile = { w: 1000, h: 500 };
  const view = { w: 800, h: 400 };

  it('never meets an edge: far from the hang, the works are still there', () => {
    for (const cam of [{ x: 0, y: 0, scale: 1 }, { x: -12345, y: 6789, scale: 1 }, { x: 1e6, y: -1e6, scale: 0.5 }]) {
      assert.ok(visibleCopies(spots, cam, view, tile).length > 0, JSON.stringify(cam));
    }
  });

  it('mounts only the copies in view, each with its own key', () => {
    const copies = visibleCopies(spots, { x: 100, y: 100, scale: 1 }, view, tile);
    assert.ok(copies.length <= 6);
    assert.equal(new Set(copies.map((c) => c.key)).size, copies.length);
    for (const c of copies) assert.ok(Math.abs(c.x - 100) <= 400 + 50 && Math.abs(c.y - 100) <= 200 + 50);
  });

  it('folds the camera into the first tile without changing the view', () => {
    const cam = { x: -2350, y: 1720, scale: 0.8 };
    const n = normalise(cam, tile);
    assert.deepEqual([n.x, n.y], [650, 220]);
    const keyless = (cs: Array<{ x: number; y: number; spot: { id: string } }>, c: { x: number; y: number }) => cs.map((k) => `${k.spot.id}:${k.x - c.x},${k.y - c.y}`).sort();
    assert.deepEqual(keyless(visibleCopies(spots, n, view, tile), n), keyless(visibleCopies(spots, cam, view, tile), cam));
  });

  it('zooms about the pointer and keeps that point still', () => {
    const cam = { x: 0, y: 0, scale: 1 };
    const z = zoomAbout(cam, view, 600, 100, 2, 0.1, 4);
    assert.equal(z.scale, 2);
    assert.ok(Math.abs((600 - 400) / 1 + 0 - ((600 - 400) / 2 + z.x)) < 1e-9);
  });

  it('steps by arrow to the nearest work ahead, across the seam', () => {
    const near = visibleCopies(spots, { x: 900, y: 100, scale: 1 }, { w: 4000, h: 2000 }, tile);
    const next = nextInDirection(near, { x: 900, y: 100, scale: 1 }, [1, 0]);
    assert.equal(next?.spot.id, 'a');
    assert.equal(next?.x, 1100);
  });

  it('asks for sharper pictures as you come closer', () => {
    assert.equal(imageStep(150, 1), 200);
    assert.equal(imageStep(150, 2), 400);
    assert.equal(imageStep(700, 2), 1600);
    assert.equal(imageStep(5000, 2), 1600);
    assert.equal(imageStep(40, 1), 100, 'far out, a small real thumbnail, never a shape');
  });

  it('coasts after a drag and comes to rest', () => {
    let state = { cam: { x: 0, y: 0, scale: 1 }, v: { x: 1, y: 0 } };
    for (let i = 0; i < 400 && state.v.x !== 0; i += 1) state = coast(state.cam, state.v, 16);
    assert.equal(state.v.x, 0);
    assert.ok(state.cam.x > 50 && state.cam.x < 400, `${state.cam.x}`);
  });
});

describe('Wander is a sortable infinite grid (components/v2/collection/gridField.ts)', async () => {
  const { arrangeGrid, columnsFor, UNIT, groupsOf, sortItems } = await import('../components/v2/collection/gridField.ts');
  const items = [
    { id: 'a', group: 'Mandalas', title: 'Zen', cm: 60 },
    { id: 'b', group: 'Light Codes', title: 'Alpha', cm: 120 },
    { id: 'c', group: 'Mandalas', title: 'Bloom', cm: null },
    { id: 'd', group: 'Light Codes', title: 'Mid', cm: 90 },
    { id: 'e', group: 'Mandalas', title: 'Arc', cm: 30 },
  ];

  it('sorts by series in catalogue order, by size largest first, and by title', () => {
    assert.deepEqual(sortItems(items, 'series').map((i) => i.id), ['e', 'c', 'a', 'b', 'd']);
    assert.deepEqual(sortItems(items, 'size').map((i) => i.id), ['b', 'd', 'a', 'e', 'c']);
    assert.deepEqual(sortItems(items, 'title').map((i) => i.id), ['b', 'e', 'c', 'd', 'a']);
  });

  it('lays every work in rows and columns, never fewer than three columns', () => {
    assert.equal(columnsFor(1), 3);
    const c = columnsFor(42);
    assert.ok((c - (42 % c)) % c <= 2, 'at most two holes in the last row of 42');
    assert.equal(64 % columnsFor(64), 0, 'the 64 fill their rows');
    const g = arrangeGrid(items, 'title');
    assert.equal(g.count, 5);
    assert.ok(g.cells.every((c) => c.in));
    const spots = new Set(g.cells.map((c) => `${c.x},${c.y}`));
    assert.equal(spots.size, 5);
    // The works pack on a fine unit, so each takes the room its size needs (A42, A44).
    assert.equal(g.tile.w, g.columns * UNIT);
    assert.equal(g.tile.h, g.rows * UNIT);
  });

  it('a filter closes the matches up into the first cells and marks the rest to drop away', () => {
    const g = arrangeGrid(items, 'series', (i) => i.group === 'Mandalas');
    assert.equal(g.count, 3);
    const inCells = g.cells.filter((c) => c.in);
    assert.deepEqual(inCells.map((c) => c.id).sort(), ['a', 'c', 'e']);
    // The matches close up at the head of the ground, the first of them in its corner (A44: no strict grid).
    assert.ok(inCells.some((c) => c.x - (c.spanW * UNIT) / 2 === 0 && c.y - (c.spanH * UNIT) / 2 === 0));
    assert.ok(g.tile.w * g.tile.h < arrangeGrid(items, 'series').tile.w * arrangeGrid(items, 'series').tile.h);
    assert.deepEqual(g.cells.filter((c) => !c.in).map((c) => c.id).sort(), ['b', 'd']);
  });

  it('offers each series with its count', () => {
    assert.deepEqual(groupsOf(items), [{ name: 'Mandalas', count: 3 }, { name: 'Light Codes', count: 2 }]);
  });
});
