import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { findByName } from '../components/admin/FindByName.tsx';
import { invitablePieces } from '../components/admin/ArtworkInvitations.tsx';

describe('finding a piece by its name in the studio', () => {
  const options = [
    { value: 'kp-1', title: 'Doorways', note: 'UL-102 · number 1' },
    { value: 'kp-2', title: 'Three Rivers', note: 'MD-905' },
  ];

  it('finds by name, number or reference, and shows nothing before typing', () => {
    assert.deepEqual(findByName(options, 'door').map((one) => one.value), ['kp-1']);
    assert.deepEqual(findByName(options, 'md-9').map((one) => one.value), ['kp-2']);
    assert.deepEqual(findByName(options, 'KP-2').map((one) => one.value), ['kp-2']);
    assert.deepEqual(findByName(options, '  '), []);
  });

  it('offers only the pieces nobody keeps yet', () => {
    const row = { id: 'kp-1', pieceId: 'UL-102', editionNumber: 1, publicCode: 'AR-BCDEFGHJ', keeperBound: false };
    const found = invitablePieces([row, { ...row, id: 'kp-2', keeperBound: true }]);
    assert.deepEqual(found.map((one) => one.value), ['kp-1']);
    assert.match(found[0].note, /UL-102 · number 1 · AR-BCDEFGHJ/);
  });
});
