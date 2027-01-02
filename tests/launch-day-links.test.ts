/** Links kept from adrianrasmussen.com/v2 still open after launch, and never swallow version 2's own files. */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { tellStudioOfWords } from '../functions/api/_lib/caretakerDoor.js';

const rules = readFileSync(new URL('../public/_redirects', import.meta.url), 'utf8').split('\n')
  .filter((l) => l && !l.startsWith('#')).map((l) => l.trim().split(/\s+/)).filter(([from]) => from === '/v2' || from.startsWith('/v2/'));
const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');

describe('/v2 after launch', () => {
  it('leads each page address to the same page without /v2, and can be taken back', () => {
    assert.ok(rules.length > 15);
    for (const [from, to, code] of rules) {
      assert.equal(from.replace(/^\/v2/, '').replace('*', ':splat') || '/', to);
      assert.equal(code, '302');
      const page = to.replace('/:splat', '');
      assert.ok(app.includes(`path="${page}`), `${to} is a page`);
    }
  });

  it('leaves the files version 2 keeps in public/v2 alone', () => {
    for (const dir of readdirSync(new URL('../public/v2', import.meta.url))) assert.ok(!rules.some(([from]) => from === `/v2/${dir}/*`), dir);
  });
});

describe('the studio hears about new words', () => {
  const sent: any[] = [];
  const post = (async (_url: string, init: RequestInit) => { sent.push(JSON.parse(String(init.body))); return new Response('{}'); }) as typeof fetch;
  const counts = new Map<string, number>();
  const DB = { prepare: () => ({ bind: (bucket: string, now: number) => ({ first: async () => { counts.set(bucket, (counts.get(bucket) ?? 0) + 1); return { count: counts.get(bucket), window_start: now }; } }) }) };
  const env = { RESEND_API_KEY: 're_test_fixture', DB };

  it('names the piece and the way to take words down, five times a day at most', async () => {
    for (let i = 0; i < 7; i += 1) await tellStudioOfWords(env, { artworkId: 'UL-102', origin: 'https://adrianrasmussen.com' }, post);
    assert.equal(sent.length, 5);
    assert.deepEqual(sent[0].to, ['hello@adrianrasmussen.com']);
    assert.match(sent[0].text, /Doorways.*https:\/\/adrianrasmussen\.com\/admin\/words/s);
  });

  it('stays quiet for a piece its keeper looks after, and without a mail key', async () => {
    assert.equal(await tellStudioOfWords(env, { artworkId: 'AR-HHHHHHHH', origin: 'https://adrianrasmussen.com' }, post), false);
    assert.equal(await tellStudioOfWords({ DB }, { artworkId: 'UL-102', origin: 'https://adrianrasmussen.com' }, post), false);
  });
});
