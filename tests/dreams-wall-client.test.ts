import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  SAMPLE_WALL,
  pieceKey,
  readDreamsWall,
  readPieceShine,
  readWallEntry,
  shineFromEntries,
} from '../utils/dreamsWall.ts';
import { answersQuestion } from '../components/collector/gardenReview.tsx';
import { FULL_ARCHIVE } from '../data/mockData.ts';

const entry = {
  id: 'cga-1', kind: 'answer', body: 'Words.', question: 'Where it hangs',
  sharedAt: '2026-12-16T00:00:00.000Z', artworkId: 'UL-100', title: 'Earth', series: 'Universal Language',
  publicCode: 'AR-ONE23456', light: 47,
  city: { id: 'denpasar-id', city: 'Denpasar', country: 'Indonesia', lat: -8.65, lng: 115.2 },
};

describe('the dreams wall reader', () => {
  it('keeps only the fields the wall may show', () => {
    const read = readWallEntry({ ...entry, name: 'Private Name', authorUserId: 'auth-1', scope: 'family' });
    assert.deepEqual(Object.keys(read ?? {}).sort(), [
      'artworkId', 'body', 'city', 'id', 'kind', 'light', 'publicCode', 'question', 'series', 'sharedAt', 'signedBy', 'title',
    ]);
    assert.ok(!JSON.stringify(read).includes('Private Name'));
  });

  it('drops malformed entries and bad codes', () => {
    assert.equal(readWallEntry({ ...entry, kind: 'letter' }), null);
    assert.equal(readWallEntry({ ...entry, body: '' }), null);
    assert.equal(readWallEntry({ ...entry, publicCode: 'nope' })?.publicCode, null);
    assert.equal(readWallEntry({ ...entry, kind: 'dream' })?.question, null);
    const page = readDreamsWall({ entries: [entry, { junk: true }], next: 'not a date' });
    assert.equal(page.entries.length, 1);
    assert.equal(page.next, null);
  });

  it('opens a piece from the entries already on the wall, dream first', () => {
    const dream = { ...entry, id: 'dream-1', kind: 'dream' as const, question: null, body: 'The dream.' };
    const wall = [readWallEntry(entry)!, readWallEntry(dream)!];
    const opened = shineFromEntries(wall, 'AR-ONE23456');
    assert.equal(opened?.dream?.body, 'The dream.');
    assert.deepEqual(opened?.answers.map((a) => a.body), ['Words.']);
    assert.equal(readPieceShine({ artworkId: 'UL-100', dream: null, answers: [{ id: 'x', body: 'b', sharedAt: entry.sharedAt, name: 'n' }] })?.answers[0].body, 'b');
  });

  it('samples stand on real catalogue works and group by artwork', () => {
    for (const sample of SAMPLE_WALL) assert.ok(FULL_ARCHIVE.some((art) => art.id === sample.artworkId), sample.artworkId);
    const opened = shineFromEntries(SAMPLE_WALL, pieceKey(SAMPLE_WALL[0]));
    assert.equal(opened?.answers.length, 2);
    assert.ok(opened?.dream);
  });
});

describe('the caretaker garden routing', () => {
  const ready = { status: 'ready' as const, data: { keeperPieceId: 'kp', holds: true, answers: [], questionsAnswered: 0 } };
  const live = { answers: ready, placeAnswer: async () => 'landed' as const } as never;
  it('sends every question but the first to its own answer once answers exist', () => {
    assert.equal(answersQuestion(live, 0), false);
    assert.equal(answersQuestion(live, 3), true);
    assert.equal(answersQuestion({ answers: { status: 'ready', data: null } } as never, 3), false);
    assert.equal(answersQuestion(undefined, 3), false);
  });
});
