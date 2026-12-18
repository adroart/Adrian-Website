import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { FULL_ARCHIVE } from '../data/mockData';
import { KIND_WORDS, KIND_WORDS_LIMIT, kindWordsFor, signature, type KindWords } from '../data/v2/kindWords';

describe('kind words stay few, signed and honest', () => {
  it('every word is signed, short, and free of dashes and stars', () => {
    for (const w of KIND_WORDS) {
      assert.ok(w.name.trim(), `${w.id} has no name`);
      assert.ok(w.words.length <= (w.sample ? 200 : 420), `${w.id} is too long`);
      assert.doesNotMatch(w.words + (w.about ?? ''), /[—–★☆]/, `${w.id} has a dash or a star`);
    }
  });

  it('a pull line is their own words', () => {
    for (const w of KIND_WORDS) if (w.pull) assert.ok(w.words.toLowerCase().includes(w.pull.toLowerCase()), `${w.id} pull is not in its words`);
  });

  it('real words carry the date of the yes and where the original is', () => {
    for (const w of KIND_WORDS.filter((x) => !x.sample)) {
      assert.match(w.approved ?? '', /^\d{4}-\d{2}-\d{2}$/, `${w.id} has no approved date`);
      assert.ok(w.from?.trim(), `${w.id} does not say where the original is`);
    }
  });

  it('each kind says where it belongs', () => {
    for (const w of KIND_WORDS) {
      if (w.kind === 'working') assert.ok(w.door, `${w.id} needs a door`);
      if (w.kind === 'living') assert.ok(FULL_ARCHIVE.some((a) => a.id === w.workId), `${w.id} names no real piece`);
    }
  });

  it('samples never reach the live site', () => {
    for (const where of [{ kind: 'admiration' }, { kind: 'working', door: 'personal' }, { kind: 'working', door: 'spaces' }, { kind: 'living', workId: 'SIG-105' }] as const) {
      assert.ok(kindWordsFor(where, false).every((w) => !w.sample), JSON.stringify(where));
    }
  });

  it('real approved words replace the samples, an unapproved word never shows', () => {
    const real: KindWords = { id: 'r1', kind: 'admiration', words: 'Real.', name: 'Ari', place: 'Ubud', approved: '2026-12-16', from: 'email' };
    const unasked: KindWords = { id: 'r2', kind: 'admiration', words: 'Not yet asked.', name: 'Bo' };
    const all = [...KIND_WORDS, real, unasked];
    assert.deepEqual(kindWordsFor({ kind: 'admiration' }, true, all).map((w) => w.id), ['r1']);
    assert.deepEqual(kindWordsFor({ kind: 'admiration' }, false, all).map((w) => w.id), ['r1']);
  });

  it('shows at most a few in one place', () => {
    assert.ok(kindWordsFor({ kind: 'admiration' }, true).length <= KIND_WORDS_LIMIT.admiration);
    assert.ok(kindWordsFor({ kind: 'working', door: 'spaces' }, true).length <= KIND_WORDS_LIMIT.working);
    assert.equal(signature({ name: 'Mira', place: 'Singapore' }), 'Mira · Singapore');
  });
});
