import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { explodePose, frameFor, scrollSpread } from '../components/v2/three/explode.ts';
import { buildLayerMesh } from '../components/v2/three/model/buildMesh.ts';
import { parsePath, quantise, signedArea, simplify, toRegions } from '../components/v2/three/model/contours.ts';
import { MAGIC, packModel, unpackModel } from '../components/v2/three/model/pack.ts';
import { DEFAULT_THEME, sheetColour, theme } from '../components/v2/three/theme.ts';
import { MANDALA_SIX } from '../data/v2/takeApart.ts';
import { allowModelRequest, onRequest } from '../functions/v2/model/[name].js';

const root = new URL('..', import.meta.url).pathname;

const SQUARE_WITH_HOLE = 'M0 0H100V100H0Z M30 30h40v40h-40z';

describe('v2 take-apart: reading the layer vectors', () => {
  it('reads absolute and relative commands into closed rings', () => {
    const rings = parsePath(SQUARE_WITH_HOLE);
    assert.equal(rings.length, 2);
    assert.deepEqual(rings[1], [[30, 30], [70, 30], [70, 70], [30, 70]]);
  });

  it('flattens curves to points on the curve', () => {
    const [ring] = parsePath('M0 0C0 50 100 50 100 0Z', 0.1);
    assert.ok(ring.length > 8);
    const peak = Math.max(...ring.map((p) => p[1]));
    assert.ok(Math.abs(peak - 37.5) < 0.5, `peak ${peak}`);
  });

  it('sorts rings into an outer shape and its holes, wound opposite ways', () => {
    const regions = toRegions(parsePath(SQUARE_WITH_HOLE));
    assert.equal(regions.length, 1);
    assert.equal(regions[0].holes.length, 1);
    assert.ok(signedArea(regions[0].outer) * signedArea(regions[0].holes[0]) < 0);
  });

  it('an island inside a hole is its own region', () => {
    const regions = toRegions(parsePath(`${SQUARE_WITH_HOLE} M40 40h20v20h-20z`));
    assert.equal(regions.length, 2);
  });

  it('simplifies past cutting accuracy: straight runs lose their middle points', () => {
    const line = Array.from({ length: 50 }, (_, i) => [i * 2, 0] as [number, number]);
    const ring = [...line, [100, 50] as [number, number], [0, 50] as [number, number]];
    const s = quantise(simplify(ring, 1), 0.5);
    assert.ok(s.length <= 5, `${s.length} points`);
  });
});

describe('v2 take-apart: the packed display model', () => {
  const regions = toRegions(parsePath(SQUARE_WITH_HOLE));
  const mesh = buildLayerMesh('TEST-1', [
    { name: 'Back board', thicknessMm: 5, regions: toRegions(parsePath('M0 0H100V100H0Z')) },
    { name: 'Front', thicknessMm: 5, regions, fill: '#aa8844' },
  ]);

  it('stacks the sheets with no spacers, back board first, centred', () => {
    assert.deepEqual(mesh.meta.size, [100, 100, 10]);
    assert.deepEqual(mesh.meta.layers.map((l) => l.z0), [-5, 0]);
    assert.equal(mesh.meta.layers[1].fill, '#aa8844');
  });

  it('round trips through the packed format within a fraction of a millimetre', () => {
    const bytes = packModel(mesh, 'k');
    assert.equal(new DataView(bytes.buffer).getUint32(0, true), MAGIC);
    const back = unpackModel(bytes, 'k');
    assert.deepEqual(back.meta, JSON.parse(JSON.stringify(mesh.meta)));
    assert.deepEqual([...back.indices], [...mesh.indices]);
    for (let i = 0; i < mesh.positions.length; i += 1) assert.ok(Math.abs(back.positions[i] - mesh.positions[i]) < 0.01);
  });

  it('is scrambled: no readable meta in the file, and the wrong key does not open it', () => {
    const bytes = packModel(mesh, 'k');
    assert.ok(!Buffer.from(bytes).toString('latin1').includes('Back board'));
    assert.throws(() => unpackModel(bytes, 'wrong'));
  });

  it('the shipped Creation Unfolding model opens, with six 5 mm sheets at 71 cm', () => {
    const url = MANDALA_SIX.model!.url;
    const model = unpackModel(readFileSync(join(root, 'public', url)), MANDALA_SIX.model!.key);
    assert.equal(model.meta.workId, 'SIG-105');
    assert.equal(model.meta.layers.length, 6);
    assert.ok(model.meta.layers.every((l) => l.thicknessMm === 5));
    assert.ok(Math.abs(model.meta.size[0] - 710) < 2);
    assert.ok(readFileSync(join(root, 'public', url)).length < 1.5 * 1024 * 1024, 'phone budget');
  });
});

describe('v2 take-apart: the parting', () => {
  const z0 = [0, 5, 10, 15, 20, 25];
  it('closed is the finished piece', () => {
    const p = explodePose({ z0, widthMm: 700, spread: 0, active: null });
    assert.ok(p.dz.every((v) => v === 0));
    assert.equal(Math.abs(p.rotY), 0);
  });
  it('open pulls the front far from the back and turns the stack', () => {
    const p = explodePose({ z0, widthMm: 700, spread: 1, active: null });
    assert.ok(p.dz[5] - p.dz[0] > 700);
    assert.ok(p.rotY < 0);
  });
  it('one sheet forward stands out and the others fade', () => {
    const p = explodePose({ z0, widthMm: 700, spread: 1, active: 2 });
    const open = explodePose({ z0, widthMm: 700, spread: 1, active: null });
    assert.ok(p.dz[2] > open.dz[2]);
    assert.equal(p.presence[2], 1);
    assert.ok(p.presence[0] < 0.5);
  });
  it('frames and scroll map to the same spread', () => {
    assert.equal(frameFor(0, 24), 0);
    assert.equal(frameFor(1, 24), 23);
    assert.equal(scrollSpread(1000, 1000), 0);
    assert.ok(scrollSpread(420, 1000) > 0.999);
    assert.equal(scrollSpread(100, 1000), 1);
  });
  it('the theme only changes the look', () => {
    assert.equal(sheetColour(DEFAULT_THEME, 0, 6), DEFAULT_THEME.palette[0]);
    assert.equal(sheetColour(theme({ colours: 'source' }), 0, 6, '#123456'), '#123456');
  });
});

describe('v2 take-apart: locked down', () => {
  it('no vector or cut file, and no single layer picture, is public', () => {
    const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true })
      .flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
    const files = walk(join(root, 'public', 'v2')).filter((f) => /take-apart|model/.test(f));
    assert.ok(files.length > 0);
    for (const f of files) assert.ok(!/\.(svg|ai|pdf|dxf|eps|glb|gltf|obj|stl)$/i.test(f), f);
    assert.ok(!files.some((f) => /layer-\d+\.(webp|png|jpg)$/.test(f)), 'single layer pictures are gone');
    assert.ok(MANDALA_SIX.layers.every((l) => !l.url && !l.svgPath));
  });

  it('the model is only handed to a same-origin fetch that asks for it', async () => {
    const req = (headers: Record<string, string>) => new Request('https://v2.example.com/v2/model/12ac830bb6bd168b.bin', { headers });
    assert.ok(allowModelRequest(req({ 'X-Layer-Model': '1', 'Sec-Fetch-Site': 'same-origin', Referer: 'https://v2.example.com/making' })));
    assert.ok(!allowModelRequest(req({ 'Sec-Fetch-Site': 'none' })), 'typed into the address bar');
    assert.ok(!allowModelRequest(req({ 'X-Layer-Model': '1', 'Sec-Fetch-Site': 'cross-site' })));
    assert.ok(!allowModelRequest(req({ 'X-Layer-Model': '1', Referer: 'https://elsewhere.com/' })));
    const env = { ASSETS: { fetch: async () => new Response(new Uint8Array([1, 2, 3])) } };
    const ok = await onRequest({ request: req({ 'X-Layer-Model': '1', 'Sec-Fetch-Site': 'same-origin' }), env, params: { name: '12ac830bb6bd168b.bin' } });
    assert.equal(ok.status, 200);
    assert.match(ok.headers.get('Cache-Control')!, /private/);
    const no = await onRequest({ request: req({}), env, params: { name: '12ac830bb6bd168b.bin' } });
    assert.equal(no.status, 404);
    // The photo skins go through the same door.
    const skin = await onRequest({ request: req({ 'X-Layer-Model': '1', 'Sec-Fetch-Site': 'same-origin' }), env, params: { name: '12ac830bb6bd168b-skin-3.webp' } });
    assert.equal(skin.status, 200);
    assert.equal(skin.headers.get('Content-Type'), 'image/webp');
    const bare = await onRequest({ request: req({}), env, params: { name: '12ac830bb6bd168b-skin-3.webp' } });
    assert.equal(bare.status, 404);
    for (let i = 1; i <= MANDALA_SIX.model!.skins!; i += 1) assert.ok(existsSync(`public/v2/model/12ac830bb6bd168b-skin-${i}.webp`));
  });

  it('three.js is imported only by the take-apart scene', () => {
    const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true })
      .flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : /\.(ts|tsx)$/.test(e.name) ? [join(dir, e.name)] : []));
    const users = [...walk(join(root, 'components')), ...walk(join(root, 'utils')), ...walk(join(root, 'data'))]
      .filter((f) => /from 'three'/.test(readFileSync(f, 'utf8')))
      .map((f) => f.slice(root.length));
    assert.deepEqual(users.sort(), ['components/v2/three/TakeApartScene.ts', 'components/v2/three/model/buildMesh.ts']);
  });
});

describe('v2 take-apart: the scroll journey onto the wall (Adrian, 16 December)', async () => {
  const { journey, JOURNEY_PHASES, MIN_SHEET_MM, sheetThickness } = await import('../components/v2/three/explode.ts');
  const { grainAt, grainPixels } = await import('../components/v2/three/woodGrain.ts');
  const { journeyFrame, journeyProgress } = await import('../components/v2/piece/journey/TakeApartJourney.tsx');

  it('starts whole and facing you, ends whole on a lit wall', () => {
    const a = journey(0);
    assert.deepEqual([a.spread, a.toWall, a.wallLight, a.click], [0, 0, 0, 0]);
    const z = journey(1);
    assert.equal(z.spread, 0);
    assert.equal(z.toWall, 1);
    assert.equal(z.wallLight, 1);
    assert.equal(z.spin % 1, 0, 'a whole number of turns, so it faces you again');
  });

  it('comes apart in the middle, front still in front, back together before it moves to the wall', () => {
    const mid = journey((JOURNEY_PHASES.openEnd + JOURNEY_PHASES.holdEnd) / 2);
    assert.equal(mid.spread, 1);
    assert.equal(mid.spin, 0, 'the front stays in front: no turn by default');
    assert.equal(journey(0.4, { ...JOURNEY_PHASES, spinTurns: 1 }).spin > 0, true, 'a turn is a setting');
    assert.equal(mid.toWall, 0);
    const closed = journey(JOURNEY_PHASES.closeEnd);
    assert.equal(closed.spread, 0);
    assert.equal(closed.toWall, 0);
  });

  it('clicks in as it reaches the wall, and the light comes only after', () => {
    const near = journey(JOURNEY_PHASES.wallEnd - 0.005);
    assert.ok(near.click > 0);
    assert.equal(near.wallLight, 0);
    assert.ok(journey(JOURNEY_PHASES.lightEnd).wallLight === 1);
  });

  it('never draws a sheet under 5 mm', () => {
    assert.equal(MIN_SHEET_MM, 5);
    assert.equal(sheetThickness(3), 5);
    assert.equal(sheetThickness(undefined), 5);
    assert.equal(sheetThickness(6), 6);
    const mesh = buildLayerMesh('T', [{ name: 'a', thicknessMm: 2, regions: [{ outer: [[0, 0], [10, 0], [10, 10], [0, 10]], holes: [] }] }]);
    assert.equal(mesh.meta.layers[0].thicknessMm, 5);
  });

  it('wood grain darkens in lines and never past the sheet colour', () => {
    const vals = Array.from({ length: 200 }, (_, i) => grainAt(0.3, i / 200, 0.6));
    assert.ok(Math.min(...vals) < 0.8 && Math.max(...vals) > 0.95);
    assert.ok(vals.every((v) => v <= 1 && v >= 0.4));
    assert.ok(grainAt(0.3, 0.5, 0) === 1, 'no grain at strength 0');
    assert.equal(grainPixels(8, 0.5).length, 8 * 8 * 4);
  });

  it('scroll maps to progress through the sticky section, and to a baked frame', () => {
    assert.equal(journeyProgress(100, 3000, 800), 0);
    assert.equal(journeyProgress(-1100, 3000, 800), 0.5);
    assert.equal(journeyProgress(-5000, 3000, 800), 1);
    assert.equal(journeyFrame(0, 36), 0);
    assert.equal(journeyFrame(1, 36), 35);
    const files = readdirSync('public/v2/take-apart/creation-unfolding').filter((f) => f.startsWith('journey-'));
    assert.equal(files.length, MANDALA_SIX.baked!.journeyFrames);
  });
});

describe('the layers seating one after another (making, P37)', () => {
  const z0 = [0, 5, 10, 15, 20, 25];
  it('is unchanged without a stagger, and with one the back sheets are home before the front frame', () => {
    const plain = explodePose({ z0, widthMm: 700, spread: 0.4, active: null });
    assert.deepEqual(explodePose({ z0, widthMm: 700, spread: 0.4, active: null, stagger: 0 }).dz, plain.dz);
    const mid = explodePose({ z0, widthMm: 700, spread: 0.4, active: null, stagger: 0.6 });
    assert.equal(mid.dz[1], 0);
    assert.ok(mid.dz[5] > 0);
    assert.ok(explodePose({ z0, widthMm: 700, spread: 0, active: null, stagger: 0.6 }).dz.every((d) => d === 0));
    const open = explodePose({ z0, widthMm: 700, spread: 1, active: null, stagger: 0.6 });
    assert.deepEqual(open.dz, explodePose({ z0, widthMm: 700, spread: 1, active: null }).dz);
  });
  it('shows one sheet alone when the others are dimmed to nothing', () => {
    assert.deepEqual(explodePose({ z0, widthMm: 700, spread: 1, active: 4, dim: 0 }).presence, [0, 0, 0, 0, 1, 0]);
  });
});
