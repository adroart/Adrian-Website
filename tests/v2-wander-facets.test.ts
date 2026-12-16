import assert from 'node:assert/strict';
import test from 'node:test';

import { FULL_ARCHIVE } from '../data/mockData';
import { COLOUR_ORDER, WORK_COLOURS } from '../data/v2/workColours';
import { colourOptions, hasColour, isPlaced, lightOf, ON_GLOBE, placeOptions, readColour } from '../components/v2/collection/wanderFacets';

const placed = [
  { artworkId: 'UL-100', city: 'Ubud', glow: 0.6 },
  { artworkId: 'MAN-001', city: 'Berlin', glow: 1 },
  { artworkId: 'MAN-002', city: 'Ubud', glow: 0.83 },
];

test('every colour tag names a real work and a known family', () => {
  const ids = new Set(FULL_ARCHIVE.map((a) => a.id));
  for (const [id, fams] of Object.entries(WORK_COLOURS)) {
    assert.ok(ids.has(id), id);
    assert.ok(fams.length > 0 && fams.every((f) => COLOUR_ORDER.includes(f)), id);
  }
});

test('colour filter keeps only works in that colour, and nothing set keeps all', () => {
  assert.equal(readColour('blue'), 'blue');
  assert.equal(readColour('chartreuse'), null);
  assert.ok(hasColour('anything', null));
  assert.ok(hasColour('UL-100', 'natural'));
  assert.ok(!hasColour('UL-100', 'blue'));
  assert.ok(!hasColour('NOT-A-WORK', 'blue'), 'an untagged work never claims a colour');
  assert.deepEqual(colourOptions(['UL-100']).map((o) => o.value), ['natural']);
});

test('place offers nothing until a work is placed, then cities by count', () => {
  assert.deepEqual(placeOptions(null), []);
  assert.deepEqual(placeOptions([]), []);
  assert.deepEqual(placeOptions(placed), ['Ubud', 'Berlin']);
  assert.ok(isPlaced('UL-100', ON_GLOBE, placed));
  assert.ok(isPlaced('UL-100', 'Ubud', placed));
  assert.ok(!isPlaced('UL-100', 'Berlin', placed));
  assert.ok(!isPlaced('LC-100', ON_GLOBE, placed));
  assert.ok(isPlaced('LC-100', null, null));
});

test('the light behind a work follows its feeding glow, none when unplaced', () => {
  assert.equal(lightOf('LC-100', placed), 0);
  assert.equal(lightOf('UL-100', placed), 0.35);
  assert.equal(lightOf('MAN-001', placed), 1);
  assert.ok(lightOf('MAN-002', placed) > 0.35 && lightOf('MAN-002', placed) < 1);
});
