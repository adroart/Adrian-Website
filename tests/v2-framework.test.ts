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
import { FIRST_HALL } from '../data/v2/halls.ts';
import { groupOf, readFilters, readView } from '../components/v2/collection/filters.ts';
import { largestCm } from '../components/v2/workDisplay.ts';
import { layerOffsets } from '../components/v2/piece/dissection/offsets.ts';
import { randomLayers } from '../components/v2/piece/dissection/randomLayers.ts';
import { project } from '../components/v2/foundation/projection.ts';
import { placementSentence } from '../components/v2/foundation/useAtlasField.ts';
import { isV2Path } from '../components/v2/foundation/v2Paths.ts';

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
    for (const id of [...HERO_WORK_IDS, OPENING_WORK, ...FIRST_HALL.workIds]) {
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
    assert.deepEqual(physicalFor(byId('SIG-107'), 'one size'), { widthCm: 119, heightCm: 76, measured: false });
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
    for (const p of ['/', '/creations', '/creations/doorways-of-the-unknown-48', '/room/bodi', '/gallery', '/making', '/making/x', '/commission', '/commission/spaces', '/about', '/atlas']) {
      assert.equal(isV2Path(p, on), true, p);
    }
    for (const p of ['/works/UL-102', '/viewing/abc', '/account', '/account/orders', '/qr', '/collector', '/invoice/x', '/admin', '/writings', '/inquire', '/oracle', '/creations/multidimensional-art', '/creations/multidimensional-art/universal-language', '/creations/illuminated-works']) {
      assert.equal(isV2Path(p, on), false, p);
    }
    assert.equal(isV2Path('/atlas', { enabled: true, atlas: false }), false, 'livingLegacy keeps /atlas');
    assert.equal(isV2Path('/', { enabled: false, atlas: true }), false, 'flag off');
  });

  it('leaves the collector wording untouched', () => {
    const hash = createHash('sha256').update(readFileSync(join(root, 'components/collector/copy.ts'))).digest('hex');
    assert.equal(hash, '9ab871b4072f118fcdaeb36a41eb9450915405a18511fae472cdc2e3072bc459', 'components/collector/copy.ts changed');
  });

  it('imports nothing from the collector house, and no 3D runtime in phase 1', () => {
    for (const file of V2_FILES) {
      const text = readFileSync(file, 'utf8');
      assert.doesNotMatch(text, /from ['"][./]*components\/collector|from ['"]\.\.\/(\.\.\/)*collector\//, file);
      assert.doesNotMatch(text, /from ['"]three['"]|@react-three/, file);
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
    // about.ts is Adrian's biography (it lists his oracle cards) and v2Paths.ts names an old URL; neither is an art series page.
    for (const file of V2_FILES.filter((f) => !f.endsWith('data/v2/about.ts') && !f.endsWith('foundation/v2Paths.ts'))) {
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
    assert.deepEqual(readFilters(p('view=archive&available=1')), { available: true, series: null, size: null, light: false, category: null });
    assert.equal(readFilters(p('size=huge')).size, null);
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
    const at = (city: string) => ({ artworkId: 'UL-102', title: 't', series: null, city, country: 'X', lat: 0, lng: 0 });
    assert.equal(placementSentence([at('Lisbon')]), 'One work placed in one city.');
    assert.equal(placementSentence([at('Lisbon'), at('Lisbon'), at('Kyoto')]), '3 works placed in 2 cities.');
  });
});
