import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { onRequest } from '../functions/gallery.js';
import { V2_LAUNCHED } from '../utils/v2/launch';

const assets = (answers: Record<string, Response>) => ({
  fetch: async (req: Request) => answers[new URL(req.url).pathname]?.clone() ?? new Response('nope', { status: 404 }),
});

describe('/gallery: old redirect on the live site, Spaces on version 2', () => {
  it('keeps the live 301 to /creations, with the query, until version 2 is launched', async () => {
    const res = await onRequest({ request: new Request('https://adrianrasmussen.com/gallery?x=1'), env: { ASSETS: assets({ '/gallery': new Response('spaces') }) } } as any);
    if (V2_LAUNCHED) {
      assert.equal(await res.text(), 'spaces');
      return;
    }
    assert.equal(res.status, 301);
    assert.equal(res.headers.get('Location'), 'https://adrianrasmussen.com/creations?x=1');
  });

  it('serves the Spaces page on a v2 host, or the app shell when the asset answers with a redirect', async () => {
    const page = await onRequest({ request: new Request('https://v2.adrian-website-421.pages.dev/gallery'), env: { ASSETS: assets({ '/gallery': new Response('spaces') }) } } as any);
    assert.equal(await page.text(), 'spaces');
    const shell = await onRequest({
      request: new Request('https://v2.adrian-website-421.pages.dev/gallery'),
      env: { ASSETS: assets({ '/gallery': new Response(null, { status: 301, headers: { Location: '/creations' } }), '/': new Response('app') }) },
    } as any);
    assert.equal(await shell.text(), 'app');
    const flagged = await onRequest({ request: new Request('https://abc.adrian-website-421.pages.dev/gallery'), env: { VITE_ART_EXPERIENCE: '1', ASSETS: assets({ '/gallery': new Response('spaces') }) } } as any);
    assert.equal(await flagged.text(), 'spaces');
  });

  it('routes /gallery to the function, and _redirects no longer sends it', () => {
    assert.ok(JSON.parse(readFileSync('public/_routes.json', 'utf8')).include.includes('/gallery'));
    assert.doesNotMatch(readFileSync('public/_redirects', 'utf8'), /^\/gallery\s/m);
  });
});
