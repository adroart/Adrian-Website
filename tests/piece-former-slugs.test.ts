import { test } from 'node:test';
import assert from 'node:assert/strict';

import { FULL_ARCHIVE } from '../data/mockData';
import { isLegacyPieceParam, piecePath, resolvePiece } from '../utils/pieceSlug';

test('the old misspelled address of Pearl of Christos still finds the piece', () => {
  const art = resolvePiece(FULL_ARCHIVE, 'peral-of-christos-17');
  assert.equal(art?.id, 'UL-132');
  assert.equal(piecePath(art!), '/creations/pearl-of-christos-17');
  assert.equal(isLegacyPieceParam(art!, 'peral-of-christos-17'), true);
  assert.equal(resolvePiece(FULL_ARCHIVE, 'pearl-of-christos-17')?.id, 'UL-132');
});
