import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { after, before, beforeEach, describe, it, mock } from 'node:test';

let signedIn: string | null = null;
before(() => {
  mock.module('../lib/account/auth.server.js', {
    namedExports: {
      createAuth: () => ({
        api: { getSession: async () => signedIn && { session: { id: 's' }, user: { id: 'u', email: signedIn, emailVerified: true } } },
      }),
    },
  });
});
after(() => mock.reset());

const ORIGIN = 'https://adrianrasmussen.com';
const sql = readFileSync(new URL('../migrations/066_short_links.sql', import.meta.url), 'utf8');
let database: DatabaseSync;
let bucket: Map<string, string>;
let bucketDown = false;

function env() {
  return {
    ADMIN_EMAILS: 'artist@example.com',
    ARTWORK_REGISTRY_BACKUP: {
      async put(key: string, text: string) { if (bucketDown) throw new Error('down'); bucket.set(key, text); },
      async get(key: string) { if (bucketDown) throw new Error('down'); const text = bucket.get(key); return text === undefined ? null : { text: async () => text }; },
    },
    DB: {
      prepare(text: string) {
        let values: SQLInputValue[] = [];
        return {
          bind(...next: SQLInputValue[]) { values = next; return this; },
          async first() { return database.prepare(text).get(...values) || null; },
          async run() { return { meta: { changes: Number(database.prepare(text).run(...values).changes) } }; },
        };
      },
    },
  };
}

async function open(code: string) {
  const { onRequest } = await import('../functions/Q/[code].js');
  return onRequest({ params: { code }, request: new Request(`${ORIGIN}/Q/${code}`), env: env() });
}

async function save(method: string, body: unknown) {
  const { onRequest } = await import('../functions/api/admin/short-links.js');
  const response = await onRequest({
    request: new Request(`${ORIGIN}/api/admin/short-links`, { method, headers: { Origin: ORIGIN, Cookie: 'better-auth.session_token=t', 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    env: env(),
  });
  return { status: response.status, body: await response.json() as { error?: string; backedUp?: boolean; link?: { code: string } } };
}

beforeEach(() => {
  database = new DatabaseSync(':memory:');
  database.exec(sql);
  database.exec(sql); // safe to run twice
  signedIn = 'artist@example.com';
  bucket = new Map();
  bucketDown = false;
});

describe('short links', () => {
  it('open where the directory points, and follow a change', async () => {
    assert.equal((await save('POST', { code: '3VSB', label: 'Test', destination: '/wall/AR-K7MX4QPD?here' })).status, 201);
    const first = await open('3VSB');
    assert.equal(first.status, 302);
    assert.equal(first.headers.get('Location'), `${ORIGIN}/wall/AR-K7MX4QPD?here`);
    assert.equal(first.headers.get('Cache-Control'), 'no-store');
    assert.equal((await save('PATCH', { code: '3VSB', label: 'Test', destination: 'https://mandalacodes.com/oracle' })).status, 200);
    assert.equal((await open('3vsb')).headers.get('Location'), 'https://mandalacodes.com/oracle');
    const history = database.prepare('SELECT destination FROM short_link_changes ORDER BY id').all();
    assert.deepEqual(history.map((row) => row.destination), ['/wall/AR-K7MX4QPD?here', 'https://mandalacodes.com/oracle']);
  });

  it('choose a code when none is given, and never give one out twice', async () => {
    const made = await save('POST', { label: 'A', destination: '/works/UL-102' });
    assert.match(made.body.link!.code, /^[A-HJ-NP-Z2-9]{4}$/);
    assert.equal((await save('POST', { code: made.body.link!.code, label: 'B', destination: '/' })).body.error, 'code_taken');
  });

  it('lead only to the two sites, and never to another short link', async () => {
    for (const destination of ['https://evil.example/x', '//evil.example', '/\\evil.example', 'http://adrianrasmussen.com/', 'javascript:alert(1)', '/Q/3VSB', 'https://adrianrasmussen.com/q/3VSB', 'works', '', 'https://a@mandalacodes.com/']) {
      assert.equal((await save('POST', { label: 'x', destination })).body.error, 'invalid_destination', destination);
    }
  });

  it('are permanent: no delete, no new code', () => {
    database.exec("INSERT INTO short_links VALUES ('3VSB', '/', 'x', '2026-12-23T00:00:00Z', '2026-12-23T00:00:00Z')");
    assert.throws(() => database.exec('DELETE FROM short_links'), /short_link_permanent/);
    assert.throws(() => database.exec("UPDATE short_links SET code = '4VSB'"), /short_link_permanent/);
    assert.throws(() => database.exec('DELETE FROM short_link_changes'), /short_link_history_kept/);
  });

  it('are kept by the artist alone, and an unknown code opens nothing', async () => {
    signedIn = 'someone@example.com';
    assert.equal((await save('POST', { label: 'x', destination: '/' })).status, 403);
    signedIn = null;
    assert.equal((await save('POST', { label: 'x', destination: '/' })).status, 401);
    assert.equal((await open('ZZZZ')).status, 404);
    assert.equal((await open('ZZ')).status, 404);
  });

  it('answer 503 until the table exists', async () => {
    database = new DatabaseSync(':memory:');
    assert.equal((await open('3VSB')).status, 503);
    assert.equal((await save('POST', { label: 'x', destination: '/' })).status, 503);
  });

  it('keep working from the second copy when the database is lost, and never reuse a lost code', async () => {
    assert.equal((await save('POST', { code: '3VSB', label: 'Test', destination: '/works/UL-102' })).body.backedUp, true);
    await save('PATCH', { code: '3VSB', label: 'Test', destination: '/works/UL-100' });
    assert.equal([...bucket.keys()].filter((key) => key.startsWith('short-links/current/')).length, 1);
    database = new DatabaseSync(':memory:'); // gone altogether
    assert.equal((await open('3VSB')).headers.get('Location'), `${ORIGIN}/works/UL-100`);
    database.exec(sql); // back, but empty
    assert.equal((await open('3VSB')).headers.get('Location'), `${ORIGIN}/works/UL-100`);
    const random = mock.method(crypto, 'getRandomValues', (bytes: Uint8Array) => bytes.fill(random.mock.callCount() ? 1 : 0));
    bucket.set('short-links/current/AAAA.json', JSON.stringify({ code: 'AAAA', destination: '/' }));
    assert.equal((await save('POST', { label: 'New', destination: '/' })).body.link!.code, 'BBBB');
    random.mock.restore();
    assert.equal((await save('POST', { code: '3VSB', label: 'Test', destination: '/works/UL-100' })).status, 201); // entered again by hand
  });

  it('say so when the second copy fails, and still work', async () => {
    bucketDown = true;
    const made = await save('POST', { code: '3VSB', label: 'Test', destination: '/works/UL-102' });
    assert.deepEqual([made.status, made.body.backedUp], [201, false]);
    assert.equal((await open('3VSB')).status, 302);
    assert.equal((await open('ZZZZ')).status, 503); // cannot be sure it is unknown
  });

  it('meet a visitor with a page even when there is nowhere to go', async () => {
    for (const code of ['ZZZZ', '<b>']) {
      const page = await open(code);
      assert.equal(page.status, 404);
      assert.match(page.headers.get('Content-Type')!, /text\/html/);
      const html = await page.text();
      assert.match(html, /href="\/"/);
      assert.doesNotMatch(html, /<b>|QR|\u2014/);
    }
  });

  it('are written into the ledger, which proves itself and leaves their private names out', async () => {
    const { buildLedgerFile } = await import('../functions/api/_lib/registryLedgerExport.js');
    const { parseLedgerJsonl, verifyLedgerFile } = await import('../utils/registryLedger');
    const ledgerEnv = { DB: { prepare: (query: string) => ({
      async all() { return { results: /short_links/.test(query) ? database.prepare(query).all() : [] }; },
    }) } };
    await save('POST', { code: 'K4G7', label: 'Home of a friend', destination: '/works/UL-100' });
    await save('POST', { code: '3VSB', label: 'Home of a friend', destination: '/works/UL-102' });
    const { body } = await buildLedgerFile(ledgerEnv);
    const file = parseLedgerJsonl(body);
    assert.equal((await verifyLedgerFile(file)).ok, true);
    assert.deepEqual(file.lines.map((line) => (line.record as { code: string }).code), ['3VSB', 'K4G7']);
    assert.doesNotMatch(body, /friend/);
    assert.equal((await verifyLedgerFile(parseLedgerJsonl(body.replace('UL-102', 'UL-103')))).ok, false);
    database = new DatabaseSync(':memory:'); // before migration 066 the ledger still exports
    assert.equal((await buildLedgerFile(ledgerEnv)).lineCount, 0);
  });
});
