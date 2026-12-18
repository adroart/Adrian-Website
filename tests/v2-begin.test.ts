import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { COPY } from '../components/collector/copy.ts';
import { BEGIN_WORDS, withLight, withPiece } from '../components/v2/begin/words.ts';
import {
  PENDING_BIND_KEY,
  cleanTyped,
  mirrorCode,
  parseBirthDate,
  parseBirthTime,
  readBind,
  restoreCode,
} from '../components/v2/begin/caretakerClient.ts';

// Registering a piece in v2 (G51) carries the existing journey's words exactly.
describe('v2 registering words', () => {
  it('mirror the locked words in copy.ts', () => {
    for (const group of ['page', 'code', 'threshold', 'four', 'gathering', 'ignition', 'states'] as const) {
      for (const [key, value] of Object.entries(BEGIN_WORDS[group])) {
        assert.equal(value, (COPY as unknown as Record<string, Record<string, unknown>>)[group][key], `${group}.${key}`);
      }
    }
  });

  it('take the walk drafts from the existing journey unchanged', () => {
    const house = readFileSync(new URL('../components/collector/walk.tsx', import.meta.url), 'utf8')
      + readFileSync(new URL('../components/collector/states.tsx', import.meta.url), 'utf8');
    for (const [key, value] of Object.entries(BEGIN_WORDS.walk)) {
      assert.ok(house.includes(`'${value}'`) || house.includes(`  '${value}'`), key);
    }
  });

  it('swap the sample piece and light for the real ones', () => {
    assert.equal(withLight(BEGIN_WORDS.ignition.head, 112), 'You are Light 112');
    assert.ok(withPiece(BEGIN_WORDS.threshold.trueBody, 'Doorways').startsWith('Doorways is real'));
  });
});

describe('v2 registering client', () => {
  it('maps every bind answer the way the existing journey does', () => {
    assert.deepEqual(readBind(200, { ok: true }), { kind: 'bound' });
    assert.deepEqual(readBind(202, { status: 'claim_requested' }), { kind: 'pending' });
    assert.deepEqual(readBind(403, { error: 'code_mismatch' }), { kind: 'mismatch' });
    assert.deepEqual(readBind(403, { error: 'verified_email_required' }), { kind: 'needs_verified_email' });
    assert.deepEqual(readBind(409, { error: 'plate_not_ready' }), { kind: 'not_ready' });
    assert.deepEqual(readBind(429, { error: 'bind_rate_limited' }), { kind: 'retry' });
    assert.deepEqual(readBind(500, {}), { kind: 'retry' });
  });

  it('holds the code across sign-in once, then forgets it', () => {
    const map = new Map<string, string>();
    const store = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v); }, removeItem: (k: string) => { map.delete(k); } };
    mirrorCode('AR-ABCDEFGH', 'ABCD1234ABCD1234', store, 1000);
    assert.ok(map.has(PENDING_BIND_KEY));
    assert.equal(restoreCode('AR-ABCDEFGH', store, 2000), 'ABCD1234ABCD1234');
    assert.equal(map.has(PENDING_BIND_KEY), false);
    assert.equal(restoreCode('AR-ABCDEFGH', store, 3000), null);
    mirrorCode('AR-ABCDEFGH', 'X', store, 0);
    assert.equal(restoreCode('AR-ABCDEFGH', store, 25 * 3600 * 1000), null, 'older than a day is discarded');
    mirrorCode('AR-ABCDEFGH', 'X', store, 0);
    assert.equal(restoreCode('AR-ZZZZZZZZ', store, 10), null, 'another piece never takes it');
  });

  it('reads typed codes and birth fields like the existing journey', () => {
    assert.equal(cleanTyped('ab-cd 12 34ef56gh78ij'), 'ABCD1234EF56GH78');
    assert.equal(parseBirthDate('7 / 3 / 1990'), '1990-03-07');
    assert.equal(parseBirthTime('9:05'), '09:05');
    assert.equal(parseBirthTime('25:00'), null);
  });
});
