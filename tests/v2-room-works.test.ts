import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { FULL_ARCHIVE } from '../data/mockData';
import { HERO_WORK_IDS } from '../data/v2/experience';
import { roomWorks } from '../data/v2/roomWorks';
import { isOutside, roomsFor } from '../data/v2/rooms';

describe('room view: works to swap and rooms to pick', () => {
  const current = FULL_ARCHIVE.find((a) => a.id === 'MAN-004')!;
  const list = roomWorks(current, FULL_ARCHIVE);

  it('starts with the piece the visitor came from, then the hero pieces', () => {
    assert.equal(list[0].id, 'MAN-004');
    const heroes = list.filter((a) => HERO_WORK_IDS.includes(a.id)).map((a) => a.id);
    assert.ok(heroes.length >= 3, heroes.join());
    assert.ok(list.length <= 12);
    assert.equal(new Set(list.map((a) => a.id)).size, list.length);
  });

  it('offers outside rooms as well as inside, the lobby on the preview only', () => {
    const live = roomsFor(false);
    assert.ok(live.some(isOutside));
    assert.ok(!live.some((r) => r.type === 'lobby'));
    assert.ok(roomsFor(true).some((r) => r.type === 'lobby'));
    assert.deepEqual(live.filter(isOutside).map((r) => r.name), ['Terrace', 'Garden wall']);
  });
});

describe('spaces', () => {
  it('hangs a hero piece at its chosen room size, and others at their first size', async () => {
    const { spaceSize } = await import('../data/v2/spaces');
    assert.equal(spaceSize(FULL_ARCHIVE.find((a) => a.id === 'UL-102')!), '90 cm');
    const man = FULL_ARCHIVE.find((a) => a.id === 'MAN-004')!;
    assert.ok(spaceSize(man).length > 0);
  });
});
