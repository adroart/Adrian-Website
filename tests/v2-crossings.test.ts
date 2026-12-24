import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { placesOf } from '../components/v2/foundation/PiecePlaces';
import { FULL_ARCHIVE } from '../data/mockData';
import { gatherWords, readMandalaWords, wordsFromMandala } from '../functions/api/_lib/mandalaWords.js';
import { readPieceWall } from '../utils/pieceWall';
import { hexagramLines, pieceOfCard, readingIn } from '../utils/reading';
import { ulCardNumber } from '../utils/universalLanguage';

const work = (id: string) => FULL_ARCHIVE.find((a) => a.id === id)!;

describe('the crossings (canon/journeys.md)', () => {
  it('joins every card to one piece and draws its own six lines', () => {
    const seen = new Set<string>();
    for (let n = 1; n <= 64; n += 1) {
      assert.equal(ulCardNumber(pieceOfCard(n)!.coverImage), n);
      seen.add(hexagramLines(n)!.join(''));
    }
    assert.equal(seen.size, 64);
    assert.deepEqual(hexagramLines(1), [1, 1, 1, 1, 1, 1]);
    assert.deepEqual(hexagramLines(2), [0, 0, 0, 0, 0, 0]);
    assert.deepEqual(hexagramLines(3), [1, 0, 0, 0, 1, 0]);
    assert.deepEqual(hexagramLines(63), [1, 0, 1, 0, 1, 0]);
  });

  it('knows a reading only from a clean address', () => {
    assert.equal(readingIn('?from=mandalacodes&card=48'), 48);
    for (const bad of ['', '?card=48', '?from=elsewhere&card=48', '?from=mandalacodes&card=65', '?from=mandalacodes&card=0', '?from=mandalacodes&card=1junk', '?from=mandalacodes&card=1&card=2']) {
      assert.equal(readingIn(bad), null, bad);
    }
  });

  it('threads one piece through all its places, each carrying it', () => {
    const stops = placesOf(work('UL-102'), { reading: 48 });
    assert.deepEqual(stops.map((s) => s.word), ['Piece', 'Reading', 'Dream', 'Fire', 'Globe']);
    assert.ok(stops.every((s) => /UL-102|doorways|\/48$/.test(s.to)));
    assert.equal(placesOf(work('UL-102'), { reading: 7 })[1].word, 'Card');
    assert.deepEqual(placesOf(work('SIG-107')).map((s) => s.place), ['piece', 'dream', 'fire', 'globe']);
    assert.equal(placesOf(work('SIG-107'), { bookKey: 'AR-HHHHHHHH', lightKey: 'SIG-107:AR-HHHHHHHH' })[2].to, '/atlas?face=planet&book=AR-HHHHHHHH');
  });
});

const raw = { id: 'vin-1', pieceId: 'UL-102', text: 'May it rest here.', name: 'Ana', instagram: 'Ana.Draws', email: 'private@example.com', createdAt: '2026-12-10T10:00:00.000Z' };

describe('one fire on both sites (J16)', () => {
  it('reads the words left on Mandala Codes as words in the same fire, and never an email', () => {
    const word = wordsFromMandala(raw)!;
    assert.doesNotMatch(JSON.stringify(word), /private@example/);
    const wall = readPieceWall(gatherWords({ artworkId: 'UL-102', next: null, posts: [
      { id: 'own', body: 'Later.', createdAt: '2026-12-12T10:00:00.000Z', writer: { name: 'Ben' }, answers: [], first: true },
    ] }, [word]))!;
    assert.deepEqual(wall.posts.map((p) => [p.body, p.from, p.first]), [['Later.', undefined, undefined], ['May it rest here.', 'mandalacodes', true]]);
    assert.equal(wall.posts[1].writer.tag, 'ana.draws');
    assert.equal(wall.posts[1].writer.links.length, 1);
  });

  it('opens with its own words when Mandala Codes cannot be reached or answers strangely', async () => {
    assert.deepEqual(await readMandalaWords('UL-102', async () => { throw new Error('down'); }), []);
    assert.deepEqual(await readMandalaWords('UL-102', async () => new Response('no', { status: 500 })), []);
    assert.deepEqual(await readMandalaWords('UL-102', async () => Response.json({ intentions: [null, 3, { id: 'x' }, { ...raw, pieceId: 'UL-103' }] })), []);
    const wall = { posts: [], next: null };
    assert.equal(gatherWords(wall, []), wall);
  });

  it('asks only for the piece, and sends nothing about the reader', async () => {
    let asked: [string, RequestInit] | null = null;
    const words = await readMandalaWords('UL-102', async (url: string, init: RequestInit) => { asked = [url, init]; return Response.json({ intentions: [raw] }); });
    assert.equal(words.length, 1);
    assert.equal(asked![0], 'https://mandalacodes.com/api/wall?pieceId=UL-102');
    assert.deepEqual(asked![1].headers, { Accept: 'application/json' });
  });
});
