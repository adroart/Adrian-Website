import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { clearHeld, heldForInquiry, HELD_KEY, HELD_MAX, hold, isHeld, readHeld, release } from '../utils/v2/held';

function memoryStore() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

describe('v2 Held (FS13)', () => {
  it('holds a work and size once, newest first, and releases it', () => {
    const s = memoryStore();
    hold(s, 'UL-102', '90 cm', 1);
    hold(s, 'MAN-004', undefined, 2);
    hold(s, 'UL-102', '90 cm', 3);
    const list = readHeld(s);
    assert.deepEqual(list.map((i) => i.workId), ['UL-102', 'MAN-004']);
    assert.ok(isHeld(list, 'UL-102', '90 cm'));
    assert.ok(!isHeld(list, 'UL-102', '58 cm'), 'another size is another hold');
    assert.deepEqual(heldForInquiry(list), ['UL-102 · 90 cm', 'MAN-004']);
    assert.deepEqual(release(s, 'UL-102', '90 cm').map((i) => i.workId), ['MAN-004']);
    assert.deepEqual(clearHeld(s), []);
  });

  it('keeps at most twelve, dropping the oldest', () => {
    const s = memoryStore();
    for (let i = 0; i < HELD_MAX + 3; i += 1) hold(s, `W-${i}`, undefined, i);
    const list = readHeld(s);
    assert.equal(list.length, HELD_MAX);
    assert.equal(list[0].workId, `W-${HELD_MAX + 2}`);
  });

  it('ignores anything malformed in storage or in a request', () => {
    const s = memoryStore();
    s.setItem(HELD_KEY, JSON.stringify([{ workId: '<script>', addedAt: 1 }, { workId: 'UL-102', addedAt: 'x' }, { workId: 'UL-100', addedAt: 1 }]));
    assert.deepEqual(readHeld(s).map((i) => i.workId), ['UL-100']);
    s.setItem(HELD_KEY, 'nope');
    assert.deepEqual(readHeld(s), []);
    assert.deepEqual(hold(s, 'bad id!'), []);
    assert.deepEqual(readHeld(null), []);
  });
});
