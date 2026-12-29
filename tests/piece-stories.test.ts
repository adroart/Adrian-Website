import assert from 'node:assert/strict';
import { beforeEach, describe, it, mock } from 'node:test';

import { describeOnSite } from '../components/admin/pieceOnSite';
import { RECORDING_PART_BYTES, cleanPieceStory, recordingPath } from '../utils/pieceStories';
import { lookInside } from '../utils/recordings';

let admin = true;
mock.module('../functions/api/_lib/auth.js', {
  namedExports: {
    requireAdmin: async () => (admin ? { userId: 'a', email: 'studio@example.test' } : new Response('{"ok":false,"error":"unauthorized"}', { status: 401 })),
  },
});

const { FULL_ARCHIVE } = await import('../data/mockData.ts');
const stories = await import('../functions/api/admin/piece-stories.js');
const recordings = await import('../functions/api/admin/piece-stories/recording.js');
const publicStory = await import('../functions/api/piece-stories.js');
const publicRecording = await import('../functions/api/piece-stories/recording/[file].js');
const { recordingKey } = await import('../functions/api/_lib/pieceStories.js');

const WORK = FULL_ARCHIVE[0].id;
const ID = 'b'.repeat(32);
const story = (over = {}) => ({ id: WORK, words: 'Made up words.', voice: null, film: null, writing: null, ...over });

function bucket() {
  const files = new Map<string, { body: Uint8Array | string; version: number }>();
  const uploads = new Map<string, Map<number, Uint8Array>>();
  const upload = (key: string, uploadId: string) => ({
    uploadId,
    async uploadPart(n: number, bytes: Uint8Array) { uploads.get(uploadId)!.set(n, bytes); return { partNumber: n, etag: `part-${n}` }; },
    async abort() { uploads.delete(uploadId); },
    async complete(parts: Array<{ partNumber: number }>) {
      files.set(key, { body: Buffer.concat(parts.map((p) => uploads.get(uploadId)!.get(p.partNumber)!)), version: 1 });
      uploads.delete(uploadId);
    },
  });
  return {
    files, uploads,
    async get(key: string, options?: { range?: { offset: number; length: number } }) {
      const file = files.get(key);
      if (!file) return null;
      const { range } = options ?? {};
      return { etag: String(file.version), body: range ? file.body.slice(range.offset, range.offset + range.length) : file.body, text: async () => String(file.body) };
    },
    async head(key: string) { const file = files.get(key); return file ? { size: file.body.length } : null; },
    async put(key: string, body: string, { onlyIf }: { onlyIf: { etagDoesNotMatch?: string; etagMatches?: string } }) {
      const file = files.get(key);
      if (onlyIf.etagDoesNotMatch === '*' ? file : String(file?.version) !== onlyIf.etagMatches) return null;
      files.set(key, { body, version: (file?.version ?? 0) + 1 });
      return {};
    },
    async createMultipartUpload(key: string) { uploads.set('u1', new Map()); return upload(key, 'u1'); },
    resumeMultipartUpload: (key: string, id: string) => upload(key, id),
  };
}

let store = bucket();
const env = () => ({ ARTWORK_REGISTRY_BACKUP: store });
const at = (path: string, init?: RequestInit) => new Request(`https://example.test${path}`, init);
const keep = async (body: unknown) => {
  const response = await stories.onRequestPost({ request: at('/x', { method: 'POST', body: JSON.stringify(body) }), env: env() });
  return { status: response.status, ...(await response.json()) };
};
const read = async (work = WORK) => (await publicStory.onRequestGet({ request: at(`/x?work=${work}`), env: env() })).json();
const send = async (query: string, body?: BodyInit) => {
  const response = await recordings.onRequestPost({ request: at(`/x?id=${ID}&kind=voice&${query}`, { method: 'POST', body }), env: env() });
  return { status: response.status, ...(await response.json()) };
};
const play = (file: string, headers = {}, method = 'GET') => publicRecording.onRequest({ request: at('/x', { headers, method }), params: { file }, env: env() });

const box = (name: string, ...inside: Uint8Array[]) => {
  const body = Buffer.concat(inside);
  const head = Buffer.alloc(8);
  head.writeUInt32BE(body.length + 8);
  head.write(name, 4, 'latin1');
  return Buffer.concat([head, body]);
};
const mp4 = (codec: string, seconds: number, last = false) => {
  const times = Buffer.alloc(24);
  times.writeUInt32BE(1000, 12);
  times.writeUInt32BE(seconds * 1000, 16);
  const moov = box('moov', box('mvhd', times), box('trak', Buffer.from(`....${codec}....`)));
  const parts = [box('ftyp', Buffer.from('M4A mp42')), ...(last ? [box('mdat', Buffer.alloc(5000)), moov] : [moov, box('mdat', Buffer.alloc(5000))])];
  return new Blob([Buffer.concat(parts)]);
};

beforeEach(() => { admin = true; store = bucket(); });

describe('a story, checked', () => {
  it('keeps his words as he wrote them, paragraphs too', () => {
    const checked = cleanPieceStory(story({ words: '  One.\r\n\r\nTwo.  ' }));
    assert.ok('value' in checked);
    assert.equal(checked.value.words, 'One.\n\nTwo.');
  });
  it('refuses what a page could not show truthfully', () => {
    for (const [over, error] of [
      [{ id: 'AR-001' }, 'unknown_work'], [{ words: 'a'.repeat(20_001) }, 'words_too_long'], [{ voice: { id: '../x', seconds: 3 } }, 'invalid_recording'],
      [{ film: { id: ID, seconds: 0 } }, 'invalid_recording'], [{ writing: '../x' }, 'unknown_writing'],
    ] as const) assert.deepEqual(cleanPieceStory(story(over)), { error });
  });
});

describe('a file he chooses', () => {
  it('is known by what is inside it, with its length, wherever its contents stand', async () => {
    assert.deepEqual(await lookInside(mp4('mp4a', 65), 'voice'), { seconds: 65 });
    assert.deepEqual(await lookInside(mp4('avc1', 12, true), 'film'), { seconds: 12 });
  });
  it('is refused with the reason when many people could not play it', async () => {
    assert.deepEqual(await lookInside(mp4('hvc1', 5), 'film'), { problem: 'film_iphone_only' });
    assert.deepEqual(await lookInside(mp4('alac', 5), 'voice'), { problem: 'voice_lossless' });
    assert.deepEqual(await lookInside(new Blob(['ID3 this is an mp3 file']), 'voice'), { problem: 'not_a_voice' });
    assert.deepEqual(await lookInside(mp4('mp4a', 0), 'voice'), { problem: 'recording_unreadable' });
  });
});

describe('keeping a story', () => {
  it('answers only the studio', async () => {
    admin = false;
    assert.equal((await keep({ story: story(), shown: true, edits: null })).status, 401);
    assert.equal((await stories.onRequestGet({ request: at('/x'), env: env() })).status, 401);
    assert.equal((await send('step=begin')).status, 401);
  });
  it('tells nobody until he says yes, and takes it off again', async () => {
    const draft = await keep({ story: story(), shown: false, edits: null });
    assert.equal(draft.status, 200);
    assert.equal((await read()).story, null);
    const shown = await keep({ story: story(), shown: true, edits: draft.story.updatedAt });
    assert.deepEqual((await read()).story, story());
    await new Promise((resolve) => { setTimeout(resolve, 2); });
    await keep({ story: story(), shown: false, edits: shown.story.updatedAt });
    assert.equal((await read()).story, null);
  });
  it('never writes over a newer version, and never shows an empty story', async () => {
    const first = await keep({ story: story(), shown: true, edits: null });
    assert.equal((await keep({ story: story({ words: 'Other' }), shown: true, edits: null })).error, 'changed_elsewhere');
    assert.equal((await keep({ story: story({ words: '' }), shown: true, edits: first.story.updatedAt })).story.shown, false);
  });
  it('knows its work and its recording', async () => {
    assert.equal((await keep({ story: story({ id: 'SIG-999' }), shown: true, edits: null })).error, 'unknown_work');
    assert.equal((await keep({ story: story({ voice: { id: ID, seconds: 4, said: '' } }), shown: true, edits: null })).error, 'recording_missing');
  });
  it('may be given to a work that is not on the site yet', async () => {
    store.files.set('added-works/index.json', { body: JSON.stringify([{ id: 'SIG-950', title: 'Waiting', shown: false }]), version: 1 });
    assert.equal((await keep({ story: story({ id: 'SIG-950' }), shown: true, edits: null })).status, 200);
  });
});

describe('a recording', () => {
  const whole = new Uint8Array(RECORDING_PART_BYTES + 100).map((_, i) => i % 251);
  whole.set(Buffer.from('ftyp'), 4);
  const store2 = async () => {
    assert.equal((await send('step=begin')).upload, 'u1');
    const parts = [];
    for (const n of [1, 2]) parts.push({ partNumber: n, etag: (await send(`step=part&upload=u1&part=${n}`, whole.slice((n - 1) * RECORDING_PART_BYTES, n * RECORDING_PART_BYTES))).etag });
    assert.equal((await send('step=finish&upload=u1', JSON.stringify({ parts }))).status, 200);
  };
  it('arrives in parts and plays in the parts an iPhone asks for', async () => {
    await store2();
    assert.equal((store.files.get(recordingKey('voice', ID))!.body as Uint8Array).length, whole.length);
    const all = await play(`${ID}.m4a`);
    assert.equal(all.status, 200);
    assert.equal(all.headers.get('Content-Type'), 'audio/mp4');
    const two = await play(`${ID}.m4a`, { Range: 'bytes=0-1' });
    assert.equal(two.status, 206);
    assert.equal(two.headers.get('Content-Range'), `bytes 0-1/${whole.length}`);
    assert.equal((await two.arrayBuffer()).byteLength, 2);
    assert.equal((await play(`${ID}.m4a`, { Range: `bytes=${whole.length}-` })).status, 416);
    assert.equal(recordingPath('voice', ID), `/api/piece-stories/recording/${ID}.m4a`);
  });
  it('is never written over, and nothing else in the store is served', async () => {
    await store2();
    assert.equal((await send('step=begin')).status, 409);
    for (const name of [`${ID}.mp4`, 'index.json', '../index.json', `${ID}.m4a.x`, ID]) assert.equal((await play(name)).status, 404);
  });
  it('is refused when it is not a recording, or too large', async () => {
    await send('step=begin');
    assert.equal((await send('step=part&upload=u1&part=1', 'plain text, not a recording')).error, 'not_a_recording');
    assert.equal(store.uploads.size, 0);
    assert.equal((await send('step=part&upload=u1&part=26', 'x')).status, 413);
  });
});

describe('what a piece’s record says about the website', () => {
  it('names what is still missing', () => {
    const kept = { ...story(), shown: true, updatedAt: 'x' };
    assert.equal(describeOnSite(false, undefined).status, 'Not among your works yet');
    assert.equal(describeOnSite(true, undefined).story, 'none');
    assert.equal(describeOnSite(true, kept).note, 'Its story can still have your voice or a film.');
    assert.equal(describeOnSite(true, { ...kept, shown: false }).story, 'saved');
  });
});

describe('what he says of the whole series', () => {
  it('is his own text word for word, and stops before it turns to other systems and the cards', async () => {
    const { FULL_ARCHIVE } = await import('../data/mockData');
    const { seriesWords } = await import('../components/v2/piece/WordsLayer');
    const text = FULL_ARCHIVE.find((work) => work.id === 'UL-102')?.seriesDescription ?? '';
    const said = seriesWords(text);
    assert.ok(text.startsWith(said) && said.endsWith('ready for now.'));
    assert.doesNotMatch(said, /oracle/i);
    assert.equal(seriesWords(undefined), '');
  });
});

describe('the reading each Universal Language piece shows (P55)', () => {
  it('is there for all 64, and stays free of the deck and of long dashes', async () => {
    const { default: readings } = await import('../data/v2/cardReadings.json');
    const all = readings as Record<string, string[]>;
    for (let card = 1; card <= 64; card += 1) {
      const text = (all[card] ?? []).join(' ');
      assert.ok(text.length > 200, `card ${card} has no reading`);
      assert.doesNotMatch(text, /oracle|wall art|[\u2013\u2014]/i);
    }
  });
});
