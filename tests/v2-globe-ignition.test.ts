/**
 * The moment a piece becomes a light, and the embers at the studio
 * (canon/why/totality.md 8.2 and 8.5, tickets G4, G5 and G8).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  IGNITION_TIMING, createIgnition, finalFrame, ignitionDuration, ignitionFrame, ignitionLines, lerpLng, nearestLights,
  type IgnitionPlan,
} from '../components/v2/foundation/globe/ignition.ts';
import { ignitionScene, sharesTrigram } from '../components/collector/ignitionScene.ts';
import { STUDIO, describeEmbers, studioEmbers } from '../utils/studioEmbers.ts';
import { GRID_EMBER_GLOW } from '../utils/resonantGrid.ts';
import { FULL_ARCHIVE } from '../data/mockData.ts';
import type { CollectorFieldState } from '../utils/collectorField.ts';

const plan = (over: Partial<IgnitionPlan> = {}): IgnitionPlan => ({
  from: { lat: -8.51, lng: 115.26 },
  to: { lat: 37.77, lng: -122.42 },
  glow: 0.6,
  lines: [{ to: 0, kin: false }, { to: 1, kin: false }, { to: 2, kin: true }],
  reducedMotion: false,
  ...over,
});

describe('G4 · ignition', () => {
  it('turns the short way round to their city and holds it there', () => {
    assert.equal(lerpLng(170, -170, 0.5), -180);
    assert.ok(Math.abs(lerpLng(-170, 170, 0.5)) === 180);
    const p = plan();
    const end = ignitionFrame(p, IGNITION_TIMING.turnMs + 1);
    assert.ok(Math.abs(end.centre.lat - p.to.lat) < 1e-6 && Math.abs(end.centre.lng - p.to.lng) < 1e-6);
    assert.equal(end.lightPresence, 0, 'the light waits for the city to hold still');
  });

  it('swells once past its glow, then settles at it, and never loops', () => {
    const p = plan();
    const at = (ms: number) => ignitionFrame(p, ms).lightGlow;
    const start = IGNITION_TIMING.turnMs + IGNITION_TIMING.holdMs;
    const samples = Array.from({ length: 60 }, (_, i) => at(start + (i * IGNITION_TIMING.swellMs) / 59));
    const peak = Math.max(...samples);
    assert.ok(peak > p.glow, 'it swells');
    const peakAt = samples.indexOf(peak);
    for (let i = 1; i <= peakAt; i++) assert.ok(samples[i] >= samples[i - 1] - 1e-9, 'rises once');
    for (let i = peakAt + 1; i < samples.length; i++) assert.ok(samples[i] <= samples[i - 1] + 1e-9, 'then only settles');
    assert.equal(ignitionFrame(p, ignitionDuration(p) + 5000).lightGlow, p.glow);
  });

  it('draws each line once, under a second and a half', () => {
    assert.ok(IGNITION_TIMING.lineMs < 1500);
    const p = plan();
    let last = [0, 0, 0];
    for (let ms = 0; ms <= ignitionDuration(p); ms += 16) {
      const drawn = ignitionFrame(p, ms).lines.map((l) => l.drawn);
      drawn.forEach((d, i) => assert.ok(d >= last[i] - 1e-9 && d <= 1));
      last = drawn;
    }
    assert.ok(finalFrame(p).lines.every((l) => l.drawn === 1));
  });

  it('completes at once on a tap', () => {
    let clock = 0;
    const player = createIgnition(plan(), () => clock);
    clock = 100;
    assert.equal(player.frame().done, false);
    player.complete();
    assert.equal(player.frame().done, true);
  });

  it('with reduced motion: no turn, a clean fade, the lines simply present', () => {
    const p = plan({ reducedMotion: true });
    const f = ignitionFrame(p, 10);
    assert.deepEqual(f.centre, p.to);
    assert.ok(f.lines.every((l) => l.drawn === 1));
    assert.ok(f.lightGlow === p.glow);
    assert.equal(ignitionDuration(p), IGNITION_TIMING.fadeMs);
  });

  it('joins the nearest lights and every kin, never itself', () => {
    const points = [
      { lat: 0, lng: 0 }, { lat: 0, lng: 1 }, { lat: 0, lng: 2 }, { lat: 0, lng: 90 }, { lat: 0, lng: 0.5 },
    ];
    assert.deepEqual(nearestLights(points, points[4], 2, 4), [0, 1]);
    const lines = ignitionLines(points, points[4], [3], 2, 4);
    assert.deepEqual(lines, [{ to: 0, kin: false }, { to: 1, kin: false }, { to: 3, kin: true }]);
  });
});

function field(): CollectorFieldState {
  const city = { id: 'sf', label: 'San Francisco', country: 'United States', lat: 37.77, lng: -122.42 };
  const ldn = { id: 'ldn', label: 'London', country: 'United Kingdom', lat: 51.5, lng: -0.12 };
  const id = (publicCode: string | null, status: 'registered' | 'private' | 'unregistered', c: typeof city | null, ordinal: number | null) => ({
    publicCode, editionLabel: null, status, ordinal, city: c, brightness: status === 'unregistered' ? GRID_EMBER_GLOW : 0.83, markerSize: 1.2,
  });
  return {
    generatedAt: '2026-12-16T00:00:00.000Z',
    schemaVersion: 3,
    lights: [
      { artworkId: 'UL-100', title: 'A', series: 'Universal Language', year: 2024, identity: [id('AR-AAAAAAAA', 'registered', city, 47)] },
      { artworkId: 'UL-110', title: 'B', series: 'Universal Language', year: 2024, identity: [id('AR-BBBBBBBB', 'registered', ldn, 12)] },
      { artworkId: 'UL-101', title: 'C', series: 'Universal Language', year: 2024, identity: [id('AR-CCCCCCCC', 'registered', ldn, 13)] },
      { artworkId: 'SIG-100', title: 'D', series: 'Signature', year: 2023, identity: [id(null, 'unregistered', null, null), id('AR-DDDDDDDD', 'private', null, 3)] },
    ],
    facets: { series: [], years: [], places: [] },
    chainTips: {},
  };
}

describe('G4 · the scene at ignition, from the public feed alone', () => {
  it('lights their city, gathers embers at the studio, and threads kin among the 64', () => {
    const scene = ignitionScene(field(), 'AR-AAAAAAAA');
    assert.deepEqual(scene.light, { lat: 37.77, lng: -122.42, size: 1.2, glow: 0.83 });
    // UL-100 is Thunder over Wind; UL-110 Wind over Thunder shares; UL-101 Earth over Fire does not.
    assert.ok(sharesTrigram({ upper: 'Thunder', lower: 'Wind' }, { upper: 'Wind', lower: 'Thunder' }));
    assert.deepEqual(scene.kin, [0]);
    const ember = scene.lights.find((l) => l.lat === STUDIO.lat && l.lng === STUDIO.lng);
    assert.ok(ember && ember.glow === GRID_EMBER_GLOW);
    assert.equal(scene.lights.length, 3, 'a private piece is never on the globe');
  });

  it('with placement off nothing on the globe changes: no light to ignite', () => {
    const state = field();
    state.lights[0].identity[0].city = null;
    assert.equal(ignitionScene(state, 'AR-AAAAAAAA').light, null);
  });

  it('carries only coordinates, size and glow', () => {
    for (const l of ignitionScene(field(), 'AR-AAAAAAAA').lights) {
      assert.deepEqual(Object.keys(l).sort(), ['glow', 'lat', 'lng', 'size']);
    }
  });
});

describe('G5 · the gathered embers', () => {
  it('rests every unlit physical work at the studio, dim, one each, never merged', () => {
    const embers = studioEmbers(FULL_ARCHIVE, []);
    assert.ok(embers.length > 50);
    assert.equal(new Set(embers.map((e) => e.artworkId)).size, embers.length);
    for (const e of embers) {
      assert.equal(e.glow, GRID_EMBER_GLOW);
      assert.equal(e.lat, STUDIO.lat);
      assert.ok(e.size >= 0.8 && e.size <= 1.6);
      assert.deepEqual(Object.keys(e).sort(), ['artworkId', 'glow', 'kind', 'lat', 'lng', 'size'], 'an ember carries nothing else');
    }
  });

  it('a work that becomes a placed light leaves the studio', () => {
    const all = studioEmbers(FULL_ARCHIVE, []);
    const lit = all[0].artworkId;
    assert.ok(!studioEmbers(FULL_ARCHIVE, new Set([lit])).some((e) => e.artworkId === lit));
  });

  it('describes works, never people', () => {
    const words = describeEmbers(studioEmbers(FULL_ARCHIVE, []));
    assert.match(words, /works rest at the studio/);
    assert.ok(!/people|caretakers|collectors/i.test(words));
  });
});
