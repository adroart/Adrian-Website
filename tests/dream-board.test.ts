import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { FULL_ARCHIVE } from '../data/mockData.ts';
import type { CollectorFieldState } from '../utils/collectorField.ts';
import {
  SAMPLE_WALL,
  readWallEntry,
  type WallEntry,
} from '../utils/dreamsWall.ts';
import {
  buildBoard,
  groupOptions,
  kinOf,
  narrowBoard,
  statusLine,
  threadWord,
  wordsOf,
} from '../utils/dreamBoard.ts';

const UL = FULL_ARCHIVE.find((a) => a.id === 'UL-102')!;
const CITY = { id: 'denpasar-id', label: 'Denpasar, Indonesia', country: 'Indonesia', lat: -8.65, lng: 115.2 };

function field(identity: unknown[]): CollectorFieldState {
  return {
    generatedAt: '2026-12-16T00:00:00.000Z', schemaVersion: 3, facets: { series: [], years: [], places: [] }, chainTips: {},
    lights: [{ artworkId: 'UL-102', title: UL.title, series: UL.series ?? null, year: null, identity }],
  } as unknown as CollectorFieldState;
}

const held = { publicCode: 'AR-ONE23456', editionLabel: 'Original', status: 'registered', ordinal: 47, city: CITY, brightness: 0.6, markerSize: 1 };
const dream = readWallEntry({
  id: 'dream-1', kind: 'dream', body: 'That the house stays warm.', question: null, sharedAt: '2026-12-15T00:00:00.000Z',
  artworkId: 'UL-102', title: null, series: null, publicCode: 'AR-ONE23456', light: 47, city: null, signedBy: { name: 'Miriam' },
}) as WallEntry;
const answer = readWallEntry({
  id: 'cga-1', kind: 'answer', body: 'The long wall.', question: 'A day in this house', sharedAt: '2026-12-16T00:00:00.000Z',
  artworkId: 'UL-102', title: null, series: null, publicCode: 'AR-ONE23456', light: 47, city: null,
}) as WallEntry;

describe('the dream board', () => {
  it('holds every catalogue piece with a picture, one card each', () => {
    const cards = buildBoard(FULL_ARCHIVE, null, []);
    assert.equal(cards.length, FULL_ARCHIVE.filter((a) => a.coverImage).length);
    assert.ok(cards.every((c) => c.status === 'at-studio'));
    assert.equal(statusLine(cards[0]), 'at the studio in Bali');
    assert.ok(!JSON.stringify(cards).includes('available'));
  });

  it('gives a registered original its own card with its Light, city, dream, signature and answers', () => {
    const cards = buildBoard(FULL_ARCHIVE, field([held]), [dream, answer]);
    const card = cards.find((c) => c.publicCode === 'AR-ONE23456')!;
    assert.equal(card.key, 'UL-102:AR-ONE23456');
    assert.equal(card.status, 'anchored');
    assert.equal(card.light, 47);
    assert.equal(statusLine(card), 'alive in Denpasar');
    assert.equal(card.dream, 'That the house stays warm.');
    assert.deepEqual(card.signedBy, { name: 'Miriam', links: [] });
    assert.deepEqual(card.answers.map((a) => a.question), ['A day in this house']);
    assert.equal(card.code, 48);
    assert.equal(cards.filter((c) => c.artworkId === 'UL-102').length, 1);
  });

  it('keeps a held piece with no public city private, and two originals as two cards', () => {
    const other = { ...held, publicCode: 'AR-TWO23456', ordinal: 48, city: null, status: 'private' };
    const cards = buildBoard(FULL_ARCHIVE, field([held, other]), []);
    const pair = cards.filter((c) => c.artworkId === 'UL-102');
    assert.equal(pair.length, 2);
    assert.equal(pair[1].status, 'held-private');
    assert.equal(statusLine(pair[1]), 'held, location private');
  });

  it('puts pieces holding words first, and narrows by kind, status and words', () => {
    const cards = buildBoard(FULL_ARCHIVE, field([held]), [dream]);
    const first = narrowBoard(cards, { group: 'all', status: 'all', search: '', sort: 'dreams' });
    assert.equal(first[0].publicCode, 'AR-ONE23456');
    const mandalas = narrowBoard(cards, { group: 'Mandala', status: 'all', search: '', sort: 'record' });
    assert.ok(mandalas.length > 0 && mandalas.every((c) => c.group === 'Mandala'));
    assert.equal(narrowBoard(cards, { group: 'all', status: 'anchored', search: '', sort: 'title' }).length, 1);
    assert.equal(narrowBoard(cards, { group: 'all', status: 'all', search: 'stays warm', sort: 'record' }).length, 1);
    assert.equal(narrowBoard(cards, { group: 'all', status: 'all', search: 'miriam', sort: 'record' }).length, 1);
    const groups = groupOptions(cards);
    assert.equal(groups[0].value, 'all');
    assert.equal(groups[1].value, 'Universal Language');
  });

  it('lays the preview sample words on real works', () => {
    const cards = buildBoard(FULL_ARCHIVE, null, SAMPLE_WALL);
    const ul = cards.find((c) => c.artworkId === 'UL-102')!;
    assert.ok(ul.dream);
    assert.equal(ul.answers.length, 2);
    assert.equal(ul.city, 'Denpasar');
  });

  it('reads thread words: lower case, letters only, small and quiet words dropped', () => {
    assert.equal(threadWord('Children,'), 'children');
    assert.equal(threadWord('that'), null);
    assert.equal(threadWord('sea'), null);
    assert.deepEqual([...wordsOf({ dream: 'That the house stays warm.', answers: [{ id: 'a', question: null, body: 'The long wall.', sharedAt: '' }] })].sort(), ['house', 'long', 'stays', 'wall', 'warm']);
  });

  it('gathers pieces by a word thread', () => {
    const other = readWallEntry({
      id: 'dream-2', kind: 'dream', body: 'A warm room for strangers.', question: null, sharedAt: '2026-12-14T00:00:00.000Z',
      artworkId: 'MAN-004', title: null, series: null, publicCode: null, light: null, city: null,
    }) as WallEntry;
    const cards = buildBoard(FULL_ARCHIVE, field([held]), [dream, answer, other]);
    const thread = narrowBoard(cards, { group: 'all', status: 'all', search: '', sort: 'dreams', word: 'Warm' });
    assert.deepEqual(thread.map((c) => c.artworkId).sort(), ['MAN-004', 'UL-102']);
  });

  it('names kin with readable reasons, shared words first, and never itself', () => {
    const other = readWallEntry({
      id: 'dream-2', kind: 'dream', body: 'A warm room for strangers.', question: null, sharedAt: '2026-12-14T00:00:00.000Z',
      artworkId: 'MAN-004', title: null, series: null, publicCode: null, light: null, city: null,
    }) as WallEntry;
    const cards = buildBoard(FULL_ARCHIVE, field([held]), [dream, answer, other]);
    const mine = cards.find((c) => c.publicCode === 'AR-ONE23456')!;
    const kin = kinOf(mine, cards);
    assert.equal(kin[0].card.artworkId, 'MAN-004');
    assert.deepEqual(kin[0].bonds, ['shares "warm"']);
    assert.ok(kin.every((k) => k.card.key !== mine.key));
    assert.ok(kin.slice(1).every((k) => k.bonds.includes('same kind of work')));
    assert.ok(kin.length <= 6);
  });
});

