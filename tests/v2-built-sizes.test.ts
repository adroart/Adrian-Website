import assert from 'node:assert/strict';
import test from 'node:test';

import { FULL_ARCHIVE } from '../data/mockData';
import { AT_STUDIO, splitSizes } from '../data/v2/builtSizes';
import { sizeChoicesFor } from '../data/v2/sizes';

const doorways = FULL_ARCHIVE.find((a) => a.id === 'UL-102')!;
const choices = sizeChoicesFor(doorways);

test('a counted, available original is built now and says where it is (S10, S11)', () => {
  const split = splitSizes(doorways, choices, [{ id: 'o1', artworkId: 'UL-102', size: '90 cm', status: 'available', dispatchRegion: 'Bali' }]);
  assert.deepEqual(split.now.map((c) => [c.size, c.where]), [['90 cm', 'At a shop in Canggu, Bali']]);
  assert.ok(split.onPayment.every((c) => c.size !== '90 cm'));
  assert.equal(split.onPayment.at(-1)?.origin, 'custom');
});

test('nothing counted means nothing is built now, never guessed (S2)', () => {
  const split = splitSizes(doorways, choices, null);
  assert.equal(split.now.length, 0);
  assert.equal(split.onPayment.length, choices.length);
});

test('a counted original with no stated place is at the studio', () => {
  const art = FULL_ARCHIVE.find((a) => a.id === 'SIG-105')!;
  const split = splitSizes(art, sizeChoicesFor(art), [{ id: 'o2', artworkId: 'SIG-105', size: 'one size', status: 'available', dispatchRegion: null }]);
  assert.deepEqual(split.now.map((c) => c.where), [AT_STUDIO]);
});
