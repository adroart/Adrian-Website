import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { parseRange } from '../functions/_shared/byteRange.mjs';
import { onRequest } from '../functions/v2/film/[[path]].js';

const FILM = Uint8Array.from({ length: 1000 }, (_, i) => i % 251);
const ASSETS = {
  fetch: async (request: Request) => (new URL(request.url).pathname.endsWith('/missing.mp4')
    ? new Response('<html>', { headers: { 'Content-Type': 'text/html' } })
    : new Response(request.method === 'HEAD' ? null : FILM, { headers: { 'Content-Type': 'video/mp4', ETag: '"film"', 'Content-Length': '1000' } })),
};
const ask = (headers: Record<string, string> = {}, name = 'a.mp4', method = 'GET') =>
  onRequest({ request: new Request(`https://adrianrasmussen.com/v2/film/opening/${name}`, { method, headers }), env: { ASSETS } } as any);

describe('films play in Safari: byte ranges', () => {
  it('reads what a range asks for', () => {
    assert.deepEqual(parseRange('bytes=0-1', 1000), { start: 0, end: 1 });
    assert.deepEqual(parseRange('bytes=990-', 1000), { start: 990, end: 999 });
    assert.deepEqual(parseRange('bytes=0-5000', 1000), { start: 0, end: 999 });
    assert.deepEqual(parseRange('bytes=-10', 1000), { start: 990, end: 999 });
    assert.equal(parseRange('bytes=1000-', 1000), 'unsatisfiable');
    for (const other of [null, '', 'bytes=-', 'bytes=5-2', 'bytes=0-1,4-5', 'lines=0-1']) assert.equal(parseRange(other, 1000), null);
  });

  it('answers Safari’s first question with two bytes, not the film', async () => {
    const res = await ask({ Range: 'bytes=0-1', 'If-None-Match': '"film"' });
    assert.equal(res.status, 206);
    assert.equal(res.headers.get('Content-Range'), 'bytes 0-1/1000');
    assert.equal(res.headers.get('Content-Length'), '2');
    assert.equal(res.headers.get('Content-Type'), 'video/mp4');
    assert.deepEqual(new Uint8Array(await res.arrayBuffer()), FILM.slice(0, 2));
  });

  it('gives the whole film when nothing, or an older copy, is asked about', async () => {
    for (const headers of [{}, { Range: 'bytes=0-1', 'If-Range': '"older"' }] as Record<string, string>[]) {
      const res = await ask(headers);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('Accept-Ranges'), 'bytes');
      assert.equal((await res.arrayBuffer()).byteLength, 1000);
    }
    assert.equal((await ask({ Range: 'bytes=0-1', 'If-Range': '"film"' })).status, 206);
  });

  it('says so when the part is past the end, and leaves pictures and missing films alone', async () => {
    const past = await ask({ Range: 'bytes=2000-' });
    assert.equal(past.status, 416);
    assert.equal(past.headers.get('Content-Range'), 'bytes */1000');
    assert.equal((await ask({ Range: 'bytes=0-1' }, 'missing.mp4')).headers.get('Content-Type'), 'text/html');
    assert.equal((await ask({ Range: 'bytes=0-1' }, 'poster.jpg')).status, 200);
  });

  it('cuts a film kept with the pictures as it streams, whether or not that Worker cuts it', async (t) => {
    const about = (headers: Record<string, string>, method = 'GET') =>
      onRequest({ request: new Request('https://adrianrasmussen.com/v2/film/about/star-dance.mp4', { method, headers }), env: { ASSETS } } as any);
    const stream = () => new ReadableStream({
      start(c) { for (let i = 0; i < 1000; i += 64) c.enqueue(FILM.slice(i, i + 64)); c.close(); },
    });
    const asked: [string, string | null][] = [];
    let reply = () => new Response(stream(), { headers: { 'Content-Type': 'video/mp4', 'Content-Length': '1000' } });
    t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
      asked.push([url, new Headers(init.headers).get('Range')]);
      return reply();
    });
    for (const [range, start, end] of [['bytes=0-1', 0, 1], ['bytes=100-299', 100, 299], ['bytes=990-', 990, 999]] as const) {
      const res = await about({ Range: range });
      assert.equal(res.status, 206);
      assert.equal(res.headers.get('Content-Range'), `bytes ${start}-${end}/1000`);
      assert.deepEqual(new Uint8Array(await res.arrayBuffer()), FILM.slice(start, end + 1));
    }
    assert.match(asked[0][0], /\/media\/video\/1659598159715_vc8cqr-browser\.mp4$/);
    assert.equal(asked[0][1], 'bytes=0-1');
    assert.equal((await about({ Range: 'bytes=1000-' })).status, 416);
    assert.equal((await (await about({})).arrayBuffer()).byteLength, 1000);

    // sent without its length
    reply = () => new Response(stream(), { headers: { 'Content-Type': 'video/mp4' } });
    assert.equal((await about({ Range: 'bytes=0-1' })).headers.get('Content-Range'), 'bytes 0-1/1000');

    // already a part: passed on as it is
    reply = () => new Response(FILM.slice(5, 7), { status: 206, headers: { 'Content-Type': 'video/mp4', 'Content-Range': 'bytes 5-6/1000', 'Content-Length': '2' } });
    const part = await about({ Range: 'bytes=5-6' });
    assert.equal(part.status, 206);
    assert.equal(part.headers.get('Content-Range'), 'bytes 5-6/1000');
  });

  it('is on the address list Cloudflare sends to the functions', () => {
    assert.ok(JSON.parse(readFileSync('public/_routes.json', 'utf8')).include.includes('/v2/film/*'));
  });
});
