import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { ARC_MAX_LIFT, GRID_LOOK, arcFed, arcLift, arcPath, arcTaper, pulseAt } from '../components/v2/foundation/globe/arcs.ts';
import { buildNetwork, dot, greatCircle, isConnected, toVec } from '../components/v2/foundation/globe/network.ts';
import { composeLights, describeGlobe, focusIndex } from '../components/v2/foundation/globe/lights.ts';
import { clusterLights, places, spiralOffset, spiralRadius } from '../components/v2/foundation/globe/cluster.ts';

const root = new URL('..', import.meta.url).pathname;

const CITIES = [
  { lat: -8.51, lng: 115.26 },
  { lat: -33.87, lng: 151.21 },
  { lat: 35.68, lng: 139.69 },
  { lat: 40.71, lng: -74.0 },
  { lat: 51.51, lng: -0.13 },
  { lat: -33.92, lng: 18.42 },
  { lat: 34.05, lng: -118.24 },
  { lat: 1.35, lng: 103.82 },
  { lat: -23.55, lng: -46.63 },
];

const placement = (artworkId: string, city: string, lat: number, lng: number, markerSize = 1, glow = 0.6) => ({
  artworkId, title: artworkId, series: null, city, country: 'Somewhere', lat, lng, markerSize, glow,
});

describe('v2 globe: the grid lines', () => {
  it('joins every light into one web, each pair once', () => {
    const edges = buildNetwork(CITIES);
    assert.ok(isConnected(CITIES, edges));
    const keys = edges.map(([a, b]) => `${a}-${b}`);
    assert.equal(new Set(keys).size, keys.length);
    for (const [a, b] of edges) assert.ok(a < b);
  });

  it('is a web, not a hub and spokes', () => {
    const edges = buildNetwork(CITIES);
    const degree = new Array(CITIES.length).fill(0);
    for (const [a, b] of edges) {
      degree[a] += 1;
      degree[b] += 1;
    }
    assert.ok(edges.length >= CITIES.length, 'more lines than a bare tree');
    assert.ok(Math.max(...degree) < CITIES.length - 1, 'no single light reaches every other');
    assert.ok(degree.every((d) => d >= 1));
  });

  it('draws nothing for one light, or between two lights in the same city', () => {
    assert.deepEqual(buildNetwork([CITIES[0]]), []);
    assert.deepEqual(buildNetwork([CITIES[0], { lat: -8.5, lng: 115.25 }]), []);
  });

  it('follows the sphere: every point of an arc is on the globe', () => {
    for (const p of greatCircle(toVec(-8.5, 115.2), toVec(51.5, -0.1), 20)) {
      assert.ok(Math.abs(Math.hypot(...p) - 1) < 1e-9);
    }
    const a = toVec(0, 0);
    const b = toVec(0, 90);
    const mid = greatCircle(a, b, 2)[1];
    assert.ok(Math.abs(dot(mid, toVec(0, 45)) - 1) < 1e-9);
  });
});

describe('v2 globe: which lights show', () => {
  it('shows only the studio on the live host when nothing is placed, and invents nothing', () => {
    const live = composeLights([], false, []);
    assert.equal(live.lights.length, 1);
    assert.equal(live.lights[0].kind, 'studio');
    assert.equal(live.sample, false);
    assert.equal(composeLights(null, false, []).lights.length, 1);
  });

  it('adds a sample set only on the preview, and says so', () => {
    const preview = composeLights([], true, []);
    assert.equal(preview.sample, true);
    assert.ok(preview.lights.filter((l) => l.kind === 'placeholder').length >= 10);
    assert.ok(preview.lights.filter((l) => l.kind === 'placeholder').every((l) => l.label.startsWith('Sample')));
    assert.match(describeGlobe(preview), /sample lights stand in for placements\. They are not real\./);
  });

  it('gives every work its own light at city level, never merged (G30), and finds a work by its light', () => {
    const composed = composeLights([
      placement('UL-102', 'Lisbon', 38.72, -9.14),
      placement('UL-100', 'Lisbon', 38.72, -9.14),
      placement('LC-100', 'Oslo', 59.91, 10.75),
    ], false, []);
    assert.equal(composed.lights.length, 4);
    assert.equal(composed.works, 3);
    assert.equal(composed.lights.filter((l) => l.label === 'Lisbon, Somewhere').length, 2);
    const i = focusIndex(composed.lights, 'UL-100');
    assert.equal(composed.lights[i].label, 'Lisbon, Somewhere');
    assert.equal(composed.lights[focusIndex(composed.lights, 'NOT-PLACED')].kind, 'studio');
    assert.match(describeGlobe(composed, { id: 'UL-100', title: 'A work' }), /A work lives in Lisbon, Somewhere\. 3 works in 2 places are on the globe/);
    assert.match(describeGlobe(composed, { id: 'X', title: 'Another' }), /light is at the studio in Bali/);
  });

  it('never carries a name, a price or an address into a light', () => {
    const composed = composeLights([placement('UL-102', 'Lisbon', 38.72, -9.14)], false, []);
    for (const l of composed.lights) assert.deepEqual(Object.keys(l).sort(), ['artworkIds', 'glow', 'kind', 'label', 'lat', 'lng', 'size']);
  });

  it('carries each light\'s own size and glow from the feed, even in a shared city', () => {
    const composed = composeLights([
      placement('UL-102', 'Lisbon', 38.72, -9.14, 0.8, 0.6),
      placement('UL-100', 'Lisbon', 38.72, -9.14, 1.41, 0.83),
      placement('LC-100', 'Oslo', 59.91, 10.75, 1.27, 1),
    ], false, []);
    const lisbon = composed.lights[focusIndex(composed.lights, 'UL-100')];
    const other = composed.lights[focusIndex(composed.lights, 'UL-102')];
    const oslo = composed.lights[focusIndex(composed.lights, 'LC-100')];
    assert.equal(lisbon.size, 1.41);
    assert.equal(lisbon.glow, 0.83);
    assert.equal(other.size, 0.8);
    assert.equal(other.glow, 0.6);
    assert.equal(oslo.size, 1.27);
    assert.equal(oslo.glow, 1);
    const studio = composed.lights.find((l) => l.kind === 'studio');
    assert.equal(studio?.size, 1);
    // The studio is the dim ember of unregistered works, never the base glow of a registered light.
    assert.equal(studio?.glow, 0.24);
  });

  it('draws a light by its true size and glow, and never enlarges the focus light', () => {
    const source = readFileSync(join(root, 'components/v2/foundation/globe/renderer.ts'), 'utf8');
    assert.match(source, /lightSize\(sceneLights\[i\]\)/);
    assert.match(source, /lightGlow\(sceneLights\[i\]\)/);
    assert.doesNotMatch(source, /isFocus \? 3\.4/);
    assert.doesNotMatch(source, /\bbig\b/);
  });
});

describe('v2 globe: no thread line', () => {
  it('no v2 component draws a line from a work to the globe', () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.tsx?$/.test(name)) files.push(path);
      }
    };
    walk(join(root, 'components/v2'));
    for (const f of files) {
      const text = readFileSync(f, 'utf8');
      assert.doesNotMatch(text, /data-thread|data-globe-thread|Thread\.tsx|<Thread\b/, f);
    }
  });
});

describe('v2 globe: many lights at one place (G30, G31)', () => {
  const BALI = [
    { lat: -8.51, lng: 115.26 }, { lat: -8.51, lng: 115.26 }, { lat: -8.51, lng: 115.26 }, // Ubud
    { lat: -8.65, lng: 115.13 }, { lat: -8.65, lng: 115.13 }, // Canggu
    { lat: -8.69, lng: 115.26 }, // Sanur
    { lat: -33.87, lng: 151.21 }, // Sydney
  ];
  const rad = (px: number, r: number) => px / r;

  it('one city is one place, however many lights it holds', () => {
    const ps = places(BALI);
    assert.equal(ps.length, 4);
    assert.deepEqual(ps[0].members, [0, 1, 2]);
  });

  it('far out, the island gathers at ONE real place, never an average in the sea', () => {
    const { clusters, clusterOf } = clusterLights(BALI, rad(16, 220));
    const island = clusters[clusterOf[0]];
    assert.deepEqual(island.members, [0, 1, 2, 3, 4, 5]);
    assert.deepEqual([island.lat, island.lng], [-8.51, 115.26], 'held at Ubud, the busiest place');
    assert.notEqual(clusterOf[6], clusterOf[0], 'Sydney stays its own place');
  });

  it('closer in, the island parts to its cities, and a city never parts further', () => {
    const { clusters, clusterOf } = clusterLights(BALI, rad(16, 200000));
    assert.equal(clusters.length, 4);
    assert.equal(clusterOf[0], clusterOf[2], 'lights in one city stay together at every zoom');
    assert.notEqual(clusterOf[0], clusterOf[3]);
  });

  it('every light keeps its own dot on a spiral around the place, never stacked', () => {
    const n = 40;
    const pts = Array.from({ length: n }, (_, k) => spiralOffset(k, n, 0));
    for (let a = 0; a < n; a += 1) {
      for (let b = a + 1; b < n; b += 1) {
        assert.ok(Math.hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1]) > 3, `${a} and ${b} overlap`);
      }
    }
    assert.ok(Math.max(...pts.map(([x, y]) => Math.hypot(x, y))) <= spiralRadius(n) + 1e-9);
    assert.deepEqual(spiralOffset(0, 1, 5000), [0, 0], 'a single light sits on its place');
  });

  it('the spiral turns slowly, and stands still when time stands still', () => {
    const a = spiralOffset(3, 10, 0);
    const b = spiralOffset(3, 10, 1000);
    assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.1);
    assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 3, 'slow');
    assert.deepEqual(spiralOffset(3, 10, 0), a);
  });

  it('the renderer draws the web between places and every light in its loose cloud (A25)', () => {
    const source = readFileSync(join(root, 'components/v2/foundation/globe/renderer.ts'), 'utf8');
    assert.match(source, /clusterLights\(sceneLights, CLUSTER_PX \/ V\.r\)/);
    assert.match(source, /buildNetwork\(ps, 2\)/);
    assert.match(source, /landSeats\(/);
    // No drawn rings any more (A25: "Right now they feel like rings").
    assert.doesNotMatch(source, /orbitRadii\(/);
  });
});

describe('v2 globe: the studio embers spiral like any crowd', () => {
  it('each unplaced work is its own dim light at the studio, gathered at one place', () => {
    const embers = [1, 2, 3, 4].map((n) => ({ kind: 'ember' as const, artworkId: `SIG-${n}`, lat: -8.51, lng: 115.26, size: 1, glow: 0.24 }));
    const composed = composeLights([], false, [], embers);
    const studio = composed.lights.filter((l) => l.kind === 'studio');
    assert.equal(studio.length, 4);
    assert.ok(studio.every((l) => l.glow === 0.24 && l.artworkIds.length === 1));
    assert.equal(composed.lights[focusIndex(composed.lights, 'SIG-3')].artworkIds[0], 'SIG-3');
    const { clusters } = clusterLights(composed.lights, 16 / 220);
    assert.equal(clusters.length, 1);
    assert.equal(clusters[0].members.length, 4);
  });
});

describe('v2 globe: a crowd is a loose cloud, not rings (ruling A25)', () => {
  it('lights spread densest at the middle, each on its own place, and never on shared circles', async () => {
    const { swarmOffset, swarmRadius } = await import('../components/v2/foundation/globe/cluster.ts');
    for (const n of [2, 5, 12, 40, 120]) {
      const pts = Array.from({ length: n }, (_, k) => swarmOffset(k, n, 0, 10));
      for (let a = 0; a < n; a += 1) {
        for (let b = a + 1; b < n; b += 1) {
          assert.ok(Math.hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1]) > 0.3, `${n}: ${a} and ${b} overlap`);
        }
      }
      const radii = pts.map(([x, y]) => Math.hypot(x, y));
      assert.ok(Math.max(...radii) < swarmRadius(n, 10) * 1.4 + 20, `${n}: the cloud stays gathered round one point`);
      if (n >= 12) {
        // Not rings: the distances from the middle do not bunch onto a few values.
        const distinct = new Set(radii.map((r) => Math.round(r))).size;
        assert.ok(distinct > n * 0.5, `${n}: ${distinct} distinct radii`);
        // Densest at the middle: the first ranks sit closer in than the last.
        const inner = radii.slice(0, Math.floor(n / 4)).reduce((a, b) => a + b, 0) / Math.floor(n / 4);
        const outer = radii.slice(-Math.floor(n / 4)).reduce((a, b) => a + b, 0) / Math.floor(n / 4);
        assert.ok(inner < outer * 0.6);
      }
    }
  });

  it('each light drifts on its own, and nothing moves when time stands still', async () => {
    const { swarmOffset } = await import('../components/v2/foundation/globe/cluster.ts');
    assert.deepEqual(swarmOffset(5, 30, 0), swarmOffset(5, 30, 0));
    const moves = Array.from({ length: 30 }, (_, k) => {
      const a = swarmOffset(k, 30, 0);
      const b = swarmOffset(k, 30, 1500);
      return Math.atan2(b[1] - a[1], b[0] - a[0]);
    });
    // Not one wheel: the lights head off in many directions.
    assert.ok(new Set(moves.map((m) => Math.round(m * 2))).size >= 5);
  });
});

describe('v2 globe: the planetary orbit helpers (E3-B, now replaced on screen by the cloud, A25)', () => {
  it('lights sit on a few concentric orbits, every light on its own place', async () => {
    const { orbitOffset, orbitRadii, orbitSizes, MAX_ORBITS } = await import('../components/v2/foundation/globe/cluster.ts');
    for (const n of [2, 5, 12, 40, 120]) {
      const sizes = orbitSizes(n);
      assert.equal(sizes.reduce((a, b) => a + b, 0), n, `${n}: every light has an orbit`);
      assert.ok(sizes.length <= MAX_ORBITS, `${n}: never more than ${MAX_ORBITS} orbits`);
      const radii = orbitRadii(n, 10);
      const pts = Array.from({ length: n }, (_, k) => orbitOffset(k, n, 0, 10));
      for (const [x, y] of pts) {
        const r = Math.hypot(x, y);
        assert.ok(radii.some((R) => Math.abs(R - r) < 1e-6), 'each light rides one of the drawn orbits');
      }
      for (let a = 0; a < n; a += 1) {
        for (let b = a + 1; b < n; b += 1) {
          assert.ok(Math.hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1]) > 0.5, `${n}: ${a} and ${b} overlap`);
        }
      }
    }
  });

  it('inner orbits turn faster, and nothing moves when time stands still', async () => {
    const { orbitOffset } = await import('../components/v2/foundation/globe/cluster.ts');
    const ang = (p: [number, number]) => Math.atan2(p[1], p[0]);
    const turn = (k: number) => {
      let d = ang(orbitOffset(k, 30, 1000)) - ang(orbitOffset(k, 30, 0));
      while (d < 0) d += Math.PI * 2;
      return d;
    };
    assert.ok(turn(0) > turn(29));
    assert.deepEqual(orbitOffset(5, 30, 0), orbitOffset(5, 30, 0));
  });

  it('the grid lines are low arcs over the planet, not straight lines (A26 replaces A19)', () => {
    const source = readFileSync(join(root, 'components/v2/foundation/globe/renderer.ts'), 'utf8');
    assert.doesNotMatch(source, /straightLine\(/);
    assert.match(source, /traceArc\(clusters\[ci\]\.vec, clusters\[cj\]\.vec/);
  });
});

describe('v2 globe: the resonant grid arcs (ruling A26)', () => {
  const bali = toVec(-8.5, 115.2);
  const near = toVec(-6.2, 106.8);
  const far = toVec(51.5, -0.1);
  it('rises with distance, and never high', () => {
    assert.ok(arcLift(bali, near) < arcLift(bali, far));
    assert.ok(arcLift(bali, far) <= ARC_MAX_LIFT);
    assert.ok(ARC_MAX_LIFT <= 0.1);
  });
  it('traces the planet: starts and ends on the surface, lifted only in between', () => {
    const lift = arcLift(bali, far);
    const pts = arcPath(bali, far, lift);
    const len = (p: number[]) => Math.hypot(p[0], p[1], p[2]);
    assert.ok(Math.abs(len(pts[0]) - 1) < 1e-9);
    assert.ok(Math.abs(len(pts[pts.length - 1]) - 1) < 1e-9);
    const top = Math.max(...pts.map(len));
    assert.ok(top > 1 && top <= 1 + lift + 1e-9);
  });
  it('a part drawn line stops part way', () => {
    const half = arcPath(bali, far, 0, 0.5);
    const mid = arcPath(bali, far, 0, 1);
    const end = half[half.length - 1];
    const centre = mid[Math.floor(mid.length / 2)];
    assert.ok(Math.hypot(end[0] - centre[0], end[1] - centre[1], end[2] - centre[2]) < 0.05);
  });
  it('is brighter where both places are fed, never dark', () => {
    assert.ok(arcFed(1, 1) > arcFed(0.2, 0.2));
    assert.ok(arcFed(0, 0) > 0);
  });
  it('thins toward the middle, and the travelling light moves slower on long lines', () => {
    assert.ok(arcTaper(0.5) < arcTaper(0));
    const step = (a: typeof bali, b: typeof bali) => (pulseAt(1000, a, b, 0) - pulseAt(0, a, b, 0) + 1) % 1;
    assert.ok(step(bali, near) > step(bali, far));
  });
  it('every idea is a switch his picks can turn off, and no geometry overlay is one of them', () => {
    assert.deepEqual(Object.keys(GRID_LOOK).sort(), ['atRest', 'breath', 'fed', 'ground', 'hover', 'lowArcs', 'pulse', 'taper']);
    const source = readFileSync(join(root, 'components/v2/foundation/globe/arcs.ts'), 'utf8') + readFileSync(join(root, 'components/v2/foundation/globe/renderer.ts'), 'utf8');
    assert.doesNotMatch(source, /metatron|flower of life|sacredGeometry/i);
  });
});

describe('v2 globe: a crowd sits on the planet as it turns (Adrian, 16 December 2026)', () => {
  it('seats every light on the sphere, east and north of its place', async () => {
    const { seatOnSphere } = await import('../components/v2/foundation/globe/renderer.ts');
    const at = toVec(-8.5, 115.2);
    const q = seatOnSphere(at, 0.02, 0.01);
    assert.ok(Math.abs(Math.hypot(q[0], q[1], q[2]) - 1) < 1e-9);
    const east = seatOnSphere(toVec(0, 0), 0.05, 0);
    const north = seatOnSphere(toVec(0, 0), 0, 0.05);
    assert.ok(east[0] > 0 && Math.abs(east[1]) < 1e-9);
    assert.ok(north[1] > 0 && Math.abs(north[0]) < 1e-9);
  });
  it('the renderer draws each light at its seat, never a flat screen offset', () => {
    const source = readFileSync(join(root, 'components/v2/foundation/globe/renderer.ts'), 'utf8');
    assert.match(source, /seatOnSphere\(spot/);
    assert.doesNotMatch(source, /offsets\[i\]|lightRise/);
  });
  it('gives every light of a crowd its own spot on land, near its place, never in the sea (A48)', async () => {
    const { landSeats, LAND_REACH } = await import('../components/v2/foundation/globe/landSeats.ts');
    // An island about the size of Bali, its place near the south coast.
    const land = (lat: number, lng: number) => (((lng - 115.15) / 0.6) ** 2 + ((lat + 8.38) / 0.24) ** 2 < 1 ? 1 : 0);
    for (const n of [1, 5, 40, 170]) {
      const { spots } = landSeats(-8.51, 115.26, n, land);
      assert.equal(spots.length, n);
      for (const s of spots) {
        assert.equal(land(s.lat, s.lng), 1, `${n}: a light at sea`);
        assert.ok(Math.hypot(s.lat + 8.51, (s.lng - 115.26) * Math.cos(0.1485)) <= LAND_REACH + 1e-9);
      }
      assert.equal(new Set(spots.map((s) => `${s.lat},${s.lng}`)).size, n, 'every light its own');
    }
    // A city whose dot falls in the water stands on its nearest shore; with no land near, at the place itself.
    assert.equal(land(landSeats(-8.64, 115.2, 1, land).spots[0].lat, landSeats(-8.64, 115.2, 1, land).spots[0].lng), 1);
    assert.deepEqual(landSeats(0, -140, 2, () => 0).spots, [{ lat: 0, lng: -140 }, { lat: 0, lng: -140 }]);
  });
});

describe('v2 globe: turning goes the way you move (Adrian, 16 December 2026: "Left moves it left, right moves it right")', () => {
  it('a drag carries the ground with the finger, and the arrow keys turn it the same way', () => {
    const renderer = readFileSync(join(root, 'components/v2/foundation/globe/renderer.ts'), 'utf8');
    const canvas = readFileSync(join(root, 'components/v2/foundation/globe/GlobeCanvas.tsx'), 'utf8');
    // The view looks at lng = centre - spin, and a place at lng L sits at x ∝ sin(L - lng): more spin, the ground moves right.
    assert.match(renderer, /lng: c\.lng - spin/);
    assert.match(renderer, /spin \+= dx \* per/);
    assert.match(canvas, /ArrowLeft: -10, ArrowRight: 10/);
    assert.match(renderer, /turn\(degrees\) \{\s*touch\(\);\s*spin \+= degrees/);
  });
});

describe('v2 piece page: the planet comes in with the scroll, holds while the art shrinks, then zooms out (A40)', () => {
  it('moves something at every step, in that order', async () => {
    const { revealView, REVEAL_FROM, ZOOM_FROM } = await import('../components/v2/piece/AtlasReveal');
    const { followerPhase } = await import('../components/v2/piece/PieceFollower');
    const { arriving, PULLBACK_CENTRE } = await import('../components/v2/foundation/globe/renderer');
    // Rising: it turns into place the whole way in, and does not zoom.
    for (let i = 1; i <= 20; i += 1) {
      assert.ok(revealView(i / 20, 0).arrive > revealView((i - 1) / 20, 0).arrive, `the planet waits at ${i}`);
      assert.equal(revealView(i / 20, 0).pull, REVEAL_FROM);
    }
    // Held: the art shrinks first, and the zoom out starts only when it has nearly gone.
    const sunk = (p: number) => followerPhase(-1, -p, p).sunk;
    assert.equal(sunk(0.1), 0);
    assert.equal(revealView(1, ZOOM_FROM).pull, REVEAL_FROM);
    assert.ok(sunk(ZOOM_FROM) > 0.8);
    for (let p = 0.15; p < 1; p += 0.05) {
      const moved = sunk(p + 0.05) > sunk(p) || revealView(1, p + 0.05).pull > revealView(1, p).pull;
      assert.ok(moved, `nothing moves at ${p.toFixed(2)}`);
    }
    assert.equal(revealView(1, 1).pull, 1);
    // It shows its curved edge first, below the top of its stage, then settles with the light in its place.
    const h = 800;
    const r = 900;
    assert.ok(arriving(r, h, 0).cy - r > 0, 'the edge of the world is in sight as it comes in');
    assert.ok(Math.abs(arriving(r, h, 1).cy - h * PULLBACK_CENTRE) < 1e-6);
    assert.ok(Math.abs(arriving(r, h, 1).turn) < 1e-6);
  });
});
