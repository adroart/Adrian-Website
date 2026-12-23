import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mountedUrl, routePath, withMount } from '../utils/v2/mount';
import { cookieOut, handle, locationOut } from '../workers/v2-mount.js';

const UP = 'https://v2.adrian-website-421.pages.dev';
const page = (html: string, init: ResponseInit = {}) => new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', ETag: '"x"' }, ...init });

async function through(url: string, init: RequestInit = {}, reply: (r: Request) => Response = () => new Response('ok')) {
  const asked: Request[] = [];
  const response: Response = await handle(new Request(url, init), {}, async (r: Request) => { asked.push(r); return reply(r); });
  return { asked, response };
}

describe('version 2 at adrianrasmussen.com/v2: the page', () => {
  it('moves root addresses under the mount, once, and leaves pictures and other sites alone', () => {
    assert.equal(withMount('/api/inquire', '/v2'), '/v2/api/inquire');
    assert.equal(withMount('/', '/v2'), '/v2/');
    assert.equal(withMount('/v2/film/a.mp4', '/v2'), '/v2/film/a.mp4');
    assert.equal(withMount('/v2', '/v2'), '/v2');
    assert.equal(withMount('/v2-notes', '/v2'), '/v2/v2-notes');
    assert.equal(withMount('/media/image/x', '/v2'), '/media/image/x');
    assert.equal(withMount('/cdn-cgi/rum?', '/v2'), '/cdn-cgi/rum?', "Cloudflare's visitor counter");
    assert.equal(withMount('//other.site/x', '/v2'), '//other.site/x');
    assert.equal(mountedUrl('https://a.test/api/x?y=1', 'https://a.test', '/v2'), 'https://a.test/v2/api/x?y=1');
    assert.equal(mountedUrl('https://b.test/api/x', 'https://a.test', '/v2'), 'https://b.test/api/x');
    assert.equal(routePath('/v2/admin', '/v2'), '/admin');
    assert.equal(routePath('/v2', '/v2'), '/');
  });

  it('does nothing anywhere else', () => {
    assert.equal(withMount('/api/inquire'), '/api/inquire');
    assert.equal(routePath('/v2/film'), '/v2/film');
  });
});

describe('version 2 at adrianrasmussen.com/v2: the pass-through', () => {
  it('asks the preview for the address without /v2, and answers only under it', async () => {
    const { asked } = await through('https://adrianrasmussen.com/v2/creations?view=all');
    assert.equal(asked[0].url, `${UP}/creations?view=all`);
    assert.equal((await through('https://adrianrasmussen.com/v2')).asked[0].url, `${UP}/`);
    const outside = await through('https://adrianrasmussen.com/v2x');
    assert.equal(outside.response.status, 404);
    assert.equal(outside.asked.length, 0);
  });

  it('never sends the live site\'s cookies to the preview, and keeps the preview\'s under /v2', async () => {
    const { asked, response } = await through('https://adrianrasmussen.com/v2/api/me', {
      headers: { Cookie: '__Secure-better-auth.session_token=LIVE; v2.__Secure-better-auth.session_token=MINE; other=1' },
    }, () => {
      const headers = new Headers();
      headers.append('Set-Cookie', '__Secure-better-auth.session_token=NEW; Max-Age=60; Path=/; HttpOnly; Secure; SameSite=Lax');
      headers.append('Set-Cookie', 'b=2; Domain=adrianrasmussen.com; Path=/');
      return new Response('{}', { headers });
    });
    assert.equal(asked[0].headers.get('Cookie'), '__Secure-better-auth.session_token=MINE');
    assert.deepEqual(response.headers.getSetCookie(), [
      'v2.__Secure-better-auth.session_token=NEW; Path=/v2; Max-Age=60; HttpOnly; Secure; SameSite=Lax',
      'v2.b=2; Path=/v2',
    ]);
    assert.equal((await through('https://adrianrasmussen.com/v2/', { headers: { Cookie: 'a=LIVE' } })).asked[0].headers.get('Cookie'), null);
    assert.equal(cookieOut('a=1'), 'v2.a=1; Path=/v2');
  });

  it('speaks for this site\'s own pages only', async () => {
    const own = await through('https://adrianrasmussen.com/v2/api/inquire', {
      method: 'POST', body: '{"a":1}', headers: { Origin: 'https://adrianrasmussen.com', Referer: 'https://adrianrasmussen.com/v2/commission' },
    });
    assert.equal(own.asked[0].headers.get('Origin'), UP);
    assert.equal(own.asked[0].headers.get('Referer'), `${UP}/commission`);
    assert.equal(await own.asked[0].text(), '{"a":1}');
    const other = await through('https://adrianrasmussen.com/v2/api/inquire', { method: 'POST', body: '{}', headers: { Origin: 'https://evil.test' } });
    assert.equal(other.asked[0].headers.get('Origin'), 'https://evil.test');
  });

  it('puts the page\'s links and files under /v2, tells it where it is, and says noindex', async () => {
    const { response } = await through('https://adrianrasmussen.com/v2/', {}, () => page('<html><head><link href="/assets/a.css"><link href="/v2/film/p.webp"><img src="/media/image/x"><a href="https://x.test/">'));
    const html = await response.text();
    assert.match(html, /<head><meta name="robots" content="noindex, nofollow"><script>window\.__V2_MOUNT__="\/v2"<\/script>/);
    assert.match(html, /href="\/v2\/assets\/a\.css"/);
    assert.match(html, /href="\/v2\/film\/p\.webp"/);
    assert.match(html, /src="\/media\/image\/x"/);
    assert.match(html, /href="https:\/\/x\.test\/"/);
    assert.equal(response.headers.get('X-Robots-Tag'), 'noindex, nofollow');
    assert.equal(response.headers.get('ETag'), null);
  });

  it('finds version 2\'s own files, and falls back to an ordinary address', async () => {
    const film = await through('https://adrianrasmussen.com/v2/film/a.mp4', { headers: { Range: 'bytes=0-1' } }, () => new Response('x', { status: 206, headers: { 'Content-Type': 'video/mp4' } }));
    assert.deepEqual(film.asked.map((r) => r.url), [`${UP}/v2/film/a.mp4`]);
    assert.equal(film.asked[0].headers.get('Range'), 'bytes=0-1');
    assert.equal(film.response.status, 206);
    const icon = await through('https://adrianrasmussen.com/v2/favicon.svg', {}, (r) => (r.url.includes('/v2/') ? page('app') : new Response('svg', { headers: { 'Content-Type': 'image/svg+xml' } })));
    assert.deepEqual(icon.asked.map((r) => r.url), [`${UP}/v2/favicon.svg`, `${UP}/favicon.svg`]);
    assert.equal(await icon.response.text(), 'svg');
    const refused = await through('https://adrianrasmussen.com/v2/model/x.bin', {}, () => new Response('Not found', { status: 404 }));
    assert.equal(refused.response.status, 404);
  });

  it('keeps redirects under /v2, unless they leave the site', () => {
    assert.equal(locationOut('/creations/', UP), '/v2/creations/');
    assert.equal(locationOut(`${UP}/inquire`, UP), '/v2/inquire');
    assert.equal(locationOut('https://mandalacodes.com/atlas', UP), 'https://mandalacodes.com/atlas');
    assert.equal(locationOut('/media/x', UP), '/media/x');
  });

  it('hides Google sign-in, which would return to the preview\'s own address', async () => {
    const { asked, response } = await through('https://adrianrasmussen.com/v2/api/auth/config');
    assert.deepEqual(await response.json(), { google: false });
    assert.equal(asked.length, 0);
  });
});
