import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { composeLights } from '../components/v2/foundation/globe/lights.ts';
import { lightReach } from '../components/v2/foundation/globe/renderer.ts';
import { FULL_ARCHIVE } from '../data/mockData.ts';
import type { CollectorFieldState } from '../utils/collectorField.ts';
import { arrivalsOf, bandOf, claimNumbers, firstInCountry, matchesKind, nextNumbers, claimName, numberText, sampleArrivals } from '../utils/arrivals.ts';
import { buildBoard, LEGACY_QUESTION, narrowBoard, withSampleArrivals } from '../utils/dreamBoard.ts';
import { GRID_BASE_GLOW, GRID_EMBER_GLOW, unclaimedWarmth } from '../utils/resonantGrid.ts';

const LISBON = { id: 'lisbon', label: 'Lisbon, Portugal', country: 'Portugal', lat: 38.72, lng: -9.14 };
const base = { editionLabel: 'Original', status: 'registered', city: LISBON, brightness: 0.6, markerSize: 1 };
const field = {
  generatedAt: '2026-12-25T00:00:00.000Z', schemaVersion: 3, facets: { series: [], years: [], places: [] }, chainTips: {},
  lights: [
    { artworkId: 'UL-102', title: 'Doorways', series: null, year: null, identity: [{ ...base, publicCode: 'AR-NEW23456', ordinal: 2, number: 1 }] },
    { artworkId: 'PC-001', title: 'The blue one', series: null, year: null, identity: [{ ...base, publicCode: 'AR-ONE23456', ordinal: 1, number: -1, legacy: true,
      came: { when: '2014', where: 'A market', size: '30 cm', story: 'It hung over the crib.', photo: true, at: '2026-12-25T00:00:00.000Z' } }] },
    { artworkId: 'UL-103', title: 'Ease', series: null, year: null, identity: [{ publicCode: null, editionLabel: null, status: 'unregistered', ordinal: null, city: null, brightness: 0.24, markerSize: 1, warmth: 0.6 }] },
  ],
} as unknown as CollectorFieldState;

describe('the order people joined (G81, G82)', () => {
  it('counts legacy down and everyone else up, and a later claim never moves an earlier number', () => {
    const claims = [{ id: 'a', ordinal: 1, legacy: true }, { id: 'b', ordinal: 2, legacy: false }, { id: 'c', ordinal: 3, legacy: true }];
    const before = claimNumbers(claims);
    assert.deepEqual([...before.values()].map((n) => n.number), [-1, 1, -2]);
    const after = claimNumbers([...claims, { id: 'd', ordinal: 4, legacy: true }, { id: 'e', ordinal: 5, legacy: false }]);
    for (const [id, n] of before) assert.deepEqual(after.get(id), n);
    assert.equal(numberText(-3), '3');
    assert.equal(claimName(-3), 'Legacy 3');
    assert.equal(claimName(47), 'Light 47');
  });

  it('reads the arrivals in claim order, says who was first in a country, and leaves the next number open', () => {
    const all = arrivalsOf(field, FULL_ARCHIVE);
    assert.deepEqual(all.map((a) => a.number), [-1, 1]);
    assert.equal(all[0].band, 'small');
    assert.equal(firstInCountry(all[0], all), 'Portugal');
    assert.equal(firstInCountry(all[1], all), null);
    assert.deepEqual(nextNumbers(all), { legacy: -2, new: 2 });
    assert.deepEqual(nextNumbers([]), { legacy: -1, new: 1 });
  });

  it('narrows by kind and by the size of the piece', () => {
    const [old, fresh] = arrivalsOf(field, FULL_ARCHIVE);
    assert.ok(matchesKind(old, 'legacy', 'small') && !matchesKind(old, 'new', undefined) && !matchesKind(old, 'legacy', 'large'));
    assert.ok(matchesKind(fresh, 'new', undefined) && !matchesKind(fresh, 'legacy', undefined));
    assert.equal(bandOf(40), 'medium');
    assert.equal(bandOf(null), null);
  });
});

describe('lights that say what a piece is, and what people put into it (G84 to G86)', () => {
  it('warms an unclaimed piece by people, always below a tended light', () => {
    assert.equal(unclaimedWarmth(0) ?? GRID_EMBER_GLOW, GRID_EMBER_GLOW);
    assert.ok(unclaimedWarmth(1)! < unclaimedWarmth(3)! && unclaimedWarmth(3)! < unclaimedWarmth(6)!);
    assert.equal(unclaimedWarmth(600), unclaimedWarmth(6));
  });

  it('a well fed light reaches further and every light stays on the ground (G86, A48)', () => {
    assert.equal(lightReach(0), 0);
    assert.ok(lightReach(1) > lightReach(0.85) && lightReach(1) <= 1);
  });

  it('gives a commission its own light before a signature piece, and stand-ins only on the preview', () => {
    const placed = { key: 'AR-ONE23456', number: -1, legacy: true, artworkId: 'SIG-101', title: 'x', series: null, city: 'Lisbon', country: 'Portugal', lat: 1, lng: 1, markerSize: 1, glow: 0.6 };
    const signature = new Set(['SIG-101']);
    const [star] = composeLights([placed], false, [], [], signature).lights.filter((l) => l.kind === 'placed');
    assert.deepEqual([star.number, star.legacy, star.rare], [-1, true, 'signature']);
    const [two] = composeLights([{ ...placed, commission: true }], false, [], [], signature).lights.filter((l) => l.kind === 'placed');
    assert.equal(two.rare, 'commission');
    assert.ok(!composeLights([], false, [], [], signature, sampleArrivals(FULL_ARCHIVE)).lights.some((l) => l.label.startsWith('Sample')));
  });
});

describe('legacy pieces on the dream board (G83)', () => {
  it('stands a piece outside the catalogue there, with its photograph and its story under his question', () => {
    const cards = buildBoard(FULL_ARCHIVE, field, []);
    const old = narrowBoard(cards, { group: 'all', status: 'all', search: '', kind: 'legacy', sort: 'dreams' } as never);
    assert.equal(old.length, 1);
    assert.equal(old[0].light, -1);
    assert.match(old[0].photo ?? '', /legacy-photo\?code=AR-ONE23456/);
    assert.deepEqual([old[0].answers[0].question, old[0].answers[0].body], [LEGACY_QUESTION, 'It hung over the crib.']);
    assert.equal(cards.find((c) => c.artworkId === 'UL-103')?.glow, 0.6);
  });

  it('never lays a stand-in over words someone really wrote', () => {
    const cards = buildBoard(FULL_ARCHIVE, null, []).map((c) => (c.artworkId === 'UL-100' ? { ...c, dream: { id: 'd', body: 'x', sharedAt: '2026-12-25T00:00:00.000Z' } as never } : c));
    const laid = withSampleArrivals(cards, sampleArrivals(FULL_ARCHIVE), false);
    assert.equal(laid.find((c) => c.artworkId === 'UL-100')?.sampleArrival, undefined);
    assert.equal(laid.find((c) => c.artworkId === 'UL-102')?.sampleArrival, true);
  });
});
