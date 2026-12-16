import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { buildNetwork, dot, greatCircle, isConnected, toVec } from '../components/v2/foundation/globe/network.ts';
import { composeLights, describeGlobe, focusIndex } from '../components/v2/foundation/globe/lights.ts';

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

  it('groups placements by city, at city level only, and finds a work by its light', () => {
    const composed = composeLights([
      placement('UL-102', 'Lisbon', 38.72, -9.14),
      placement('UL-100', 'Lisbon', 38.72, -9.14),
      placement('LC-100', 'Oslo', 59.91, 10.75),
    ], false, []);
    assert.equal(composed.lights.length, 3);
    assert.equal(composed.works, 3);
    const i = focusIndex(composed.lights, 'UL-100');
    assert.equal(composed.lights[i].label, 'Lisbon, Somewhere');
    assert.equal(composed.lights[focusIndex(composed.lights, 'NOT-PLACED')].kind, 'studio');
    assert.match(describeGlobe(composed, { id: 'UL-100', title: 'A work' }), /A work lives in Lisbon, Somewhere\. 3 works in 2 places are joined/);
    assert.match(describeGlobe(composed, { id: 'X', title: 'Another' }), /light is at the studio in Bali/);
  });

  it('never carries a name, a price or an address into a light', () => {
    const composed = composeLights([placement('UL-102', 'Lisbon', 38.72, -9.14)], false, []);
    for (const l of composed.lights) assert.deepEqual(Object.keys(l).sort(), ['artworkIds', 'glow', 'kind', 'label', 'lat', 'lng', 'size']);
  });

  it('carries each light\'s size and glow from the feed; a shared city takes the largest and warmest', () => {
    const composed = composeLights([
      placement('UL-102', 'Lisbon', 38.72, -9.14, 0.8, 0.6),
      placement('UL-100', 'Lisbon', 38.72, -9.14, 1.41, 0.83),
      placement('LC-100', 'Oslo', 59.91, 10.75, 1.27, 1),
    ], false, []);
    const lisbon = composed.lights[focusIndex(composed.lights, 'UL-100')];
    const oslo = composed.lights[focusIndex(composed.lights, 'LC-100')];
    assert.equal(lisbon.size, 1.41);
    assert.equal(lisbon.glow, 0.83);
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
