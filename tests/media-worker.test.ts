import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import worker from '../workers/media.js';
import { img } from '../utils/media';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

async function imageOptionsFor(query: string) {
  let options: Record<string, unknown> | undefined;
  globalThis.fetch = (async (_url: unknown, init?: { cf?: { image?: Record<string, unknown> } }) => {
    options = init?.cf?.image;
    return new Response('img', { headers: { 'Content-Type': 'image/jpeg' } });
  }) as typeof fetch;
  const response = await worker.fetch(
    new Request(`https://adrianrasmussen.com/media/image/18_kznsph?${query}`),
    {},
  );
  assert.equal(response.status, 200);
  return options;
}

test('a width alone scales down instead of asking for a cover crop', async () => {
  const options = await imageOptionsFor('w=600');
  assert.equal(options?.width, 600);
  assert.equal(options?.height, undefined);
  assert.equal(options?.fit, 'scale-down');
});

test('social card sizes keep their 630 and 540 heights', async () => {
  assert.deepEqual(
    [await imageOptionsFor('w=1200&h=630'), await imageOptionsFor('w=960&h=540')].map((o) => [o?.width, o?.height, o?.fit]),
    [[1200, 630, 'cover'], [960, 540, 'cover']],
  );
});

test('a height outside the allowed pairs is dropped', async () => {
  const options = await imageOptionsFor('w=1200&h=631');
  assert.equal(options?.height, undefined);
  assert.equal(options?.fit, 'scale-down');
});

test('the format comes from the URL, never from Accept', async () => {
  let options: Record<string, unknown> | undefined;
  globalThis.fetch = (async (_url: unknown, init?: { cf?: { image?: Record<string, unknown> } }) => {
    options = init?.cf?.image;
    return new Response('img');
  }) as typeof fetch;
  const formatFor = async (query: string, accept: string) => {
    await worker.fetch(
      new Request(`https://adrianrasmussen.com/media/image/18_kznsph?${query}`, { headers: { Accept: accept } }),
      {},
    );
    return options?.format;
  };
  assert.equal(await formatFor('w=600', 'image/avif,image/webp,*/*'), 'webp');
  assert.equal(await formatFor('w=600', '*/*'), 'webp');
  assert.equal(await formatFor('w=1200&h=630&format=jpg', 'image/avif'), 'jpeg');
});

test('every sized URL names its format so the cache key says what it holds', () => {
  assert.equal(img('18_kznsph', { w: 600 }), '/media/image/18_kznsph?w=600&format=webp');
  assert.equal(
    img('18_kznsph', { w: 1200, h: 630, format: 'jpg' }),
    '/media/image/18_kznsph?w=1200&h=630&format=jpg',
  );
  assert.equal(img('18_kznsph'), '/media/image/18_kznsph');
});

const FILE = Uint8Array.from({ length: 1000 }, (_, i) => i % 251);
const bucket = {
  head: async (key: string) => (key === 'video/a.mp4' ? { size: 1000 } : null),
  get: async (key: string, options?: { range?: { offset: number; length: number } }) => {
    if (key !== 'video/a.mp4') return null;
    const { offset = 0, length = 1000 } = options?.range ?? {};
    return {
      size: 1000, httpEtag: '"film"', body: new Response(FILE.slice(offset, offset + length)).body,
      writeHttpMetadata: (headers: Headers) => headers.set('Content-Type', 'video/mp4'),
    };
  },
};
const film = (headers: Record<string, string> = {}, name = 'a.mp4') =>
  worker.fetch(new Request(`https://adrianrasmussen.com/media/video/${name}`, { headers }), { MEDIA_BUCKET: bucket });

test('a film answers with the part Safari asks for', async () => {
  const part = await film({ Range: 'bytes=0-1' });
  assert.equal(part.status, 206);
  assert.equal(part.headers.get('Content-Range'), 'bytes 0-1/1000');
  assert.equal(part.headers.get('Content-Length'), '2');
  assert.equal((await part.arrayBuffer()).byteLength, 2);
  const past = await film({ Range: 'bytes=2000-' });
  assert.equal(past.status, 416);
  assert.equal(past.headers.get('Cache-Control'), 'no-store');
});

test('the whole film states its length, so the cache in front can cut it', async () => {
  for (const headers of [{}, { Range: 'bytes=0-1', 'If-Range': '"older"' }] as Record<string, string>[]) {
    const whole = await film(headers);
    assert.equal(whole.status, 200);
    assert.equal(whole.headers.get('Content-Length'), '1000');
    assert.equal(whole.headers.get('Accept-Ranges'), 'bytes');
  }
  assert.equal((await film({ Range: 'bytes=0-1' }, 'gone.mp4')).status, 404);
});
