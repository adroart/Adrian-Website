import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { currentLedger, ledgerStatus, writeLedger } from '../functions/api/_lib/plainLedger.js';
import { onRequest } from '../functions/api/_middleware.js';
import { firstChanged, readLedger } from '../utils/openLedger.ts';

/** Only the columns the ledger reads. */
function registry() {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE keeper_pieces (id, piece_id, edition_number, public_code, plate_status, recovery_code_hash, front_svg_sha256, back_svg_sha256,
      ownership_code_ciphertext, ownership_code_nonce, ownership_code_key_version, backup_status, backup_reference, plate_generated_at, plate_activated_at,
      registered_at, registration_status, lineage_head_hash, lineage_event_count);
    CREATE TABLE artwork_lineage_events (keeper_piece_id, sequence, event_type, event_at, previous_hash, event_hash, public_payload_json);
    CREATE TABLE atlas_source_chains (id, keeper_piece_id, source_system, source_reference, moved_on, source_event_count, source_head_hash);
    CREATE TABLE atlas_source_chain_events (source_chain_id, source_sequence, source_event_id, source_event_type, source_event_at, source_previous_hash, source_event_hash);
    CREATE TABLE short_links (code, destination, created_at, updated_at);`);
  const held = new Map<string, string>();
  const statement = (sql: string) => {
    const query = { all: async () => ({ results: db.prepare(sql).all() }), first: async () => db.prepare(sql).get() ?? null, bind: (...values: string[]) => ({ all: async () => ({ results: db.prepare(sql).all(...values) }), first: async () => db.prepare(sql).get(...values) ?? null }) };
    return query;
  };
  let n = 0;
  return {
    env: {
      DB: { prepare: statement },
      ARTWORK_REGISTRY_BACKUP: { get: async (k: string) => (held.has(k) ? { text: async () => held.get(k) } : null), put: async (k: string, v: string) => { held.set(k, v); } },
      LEDGER_REPOSITORY: 'someone/the-ledger', LEDGER_GITHUB_KEY: 'key', RESEND_API_KEY: 're',
    },
    register(code: string) {
      db.prepare("INSERT INTO keeper_pieces (id, piece_id, public_code, plate_status, registration_status, recovery_code_hash, registered_at) VALUES (?, 'ZZ-901', ?, 'legacy', 'registered', 'secret', '2027-01-02T00:00:00Z')").run(code, code);
      this.happens(code, 'issued');
    },
    happens(code: string, type: string) { db.prepare("INSERT INTO artwork_lineage_events VALUES (?, ?, ?, '2027-02-03T00:00:00Z', null, ?, '{}')").run(code, n += 1, type, `h${n}`); },
  };
}

/** GitHub, as far as this one file goes: it refuses a write made from an old version. */
function pretendGitHub() {
  const hub = { text: null as string | null, version: 0, down: false, loseAnswer: false, refused: 0, writes: 0, mail: [] as string[], big: false,
    fetchImpl: (async (url: string, options: { method?: string; body?: string; headers: Record<string, string> }) => {
      await new Promise((r) => setTimeout(r, Math.random() * 3));
      if (url.includes('resend')) { hub.mail.push(JSON.parse(options.body!).text); return new Response('{}'); }
      if (hub.down) throw new Error('down');
      assert.equal(url, 'https://api.github.com/repos/someone/the-ledger/contents/ledger.txt');
      assert.equal(options.headers.Authorization, 'Bearer key');
      if (options.method !== 'PUT') {
        if (hub.text === null) return new Response('{}', { status: 404 });
        if (options.headers.Accept.includes('raw')) return new Response(hub.text);
        return Response.json(hub.big ? { sha: `v${hub.version}`, encoding: 'none', content: '' } : { sha: `v${hub.version}`, encoding: 'base64', content: Buffer.from(hub.text).toString('base64').replace(/.{60}/g, '$&\n') });
      }
      const { sha, content } = JSON.parse(options.body!);
      if (hub.text !== null && sha !== `v${hub.version}`) { hub.refused += 1; return new Response('{}', { status: sha ? 409 : 422 }); }
      hub.text = Buffer.from(content, 'base64').toString('utf8');
      hub.version += 1;
      hub.writes += 1;
      if (hub.loseAnswer) { hub.loseAnswer = false; throw new Error('lost'); }
      return Response.json({}, { status: 201 });
    }) as never };
  return hub;
}
const wait = async () => {};
const lines = (text: string | null) => readLedger(text ?? '').map((l) => `${l.piece} ${l.what}`);

describe('the ledger file writes itself', () => {
  it('does nothing until it is switched on', async () => {
    const { env } = registry();
    assert.equal(await writeLedger({ ...env, LEDGER_GITHUB_KEY: '' }), null);
    assert.equal(await ledgerStatus({ ...env, LEDGER_REPOSITORY: '' }), null);
  });

  it('writes each thing that happened once, and asks GitHub nothing when nothing is new', async () => {
    const [site, hub] = [registry(), pretendGitHub()];
    const write = () => writeLedger(site.env, { fetchImpl: hub.fetchImpl, wait });
    site.register('AR-AAAAAAAA');
    assert.equal((await write())!.waiting, 0);
    site.happens('AR-AAAAAAAA', 'transferred');
    assert.equal((await ledgerStatus(site.env))!.written, false);
    await write();
    assert.deepEqual(lines(hub.text), ['AR-AAAAAAAA Written into the ledger', 'AR-AAAAAAAA Passed to a new keeper']);
    assert.deepEqual(await ledgerStatus(site.env), { lines: 2, waiting: 0, problem: null, written: true });
    hub.down = true;
    assert.equal((await write())!.problem, null, 'nothing new, so GitHub was not needed');
    assert.doesNotMatch(hub.text!, /secret/);
  });

  it('gets twenty at once in, none twice', async () => {
    const [site, hub] = [registry(), pretendGitHub()];
    await Promise.all(Array.from({ length: 20 }, async (_, i) => {
      site.register(`AR-AAAAAAA${'ABCDEFGHJKLMNPQRSTUVWXYZ'[i]}`);
      await writeLedger(site.env, { fetchImpl: hub.fetchImpl, wait });
    }));
    await writeLedger(site.env, { fetchImpl: hub.fetchImpl, wait });
    assert.ok(hub.refused > 0, 'they did get in each other\'s way');
    assert.equal(new Set(lines(hub.text)).size, 20);
    assert.equal(lines(hub.text).length, 20);
    assert.equal(await firstChanged(hub.text!), null);
  });

  it('keeps what GitHub could not take, writes it later, and tells Adrian only when it lasts', async () => {
    const [site, hub] = [registry(), pretendGitHub()];
    const on = (day: number) => writeLedger(site.env, { fetchImpl: hub.fetchImpl, wait, now: new Date(Date.UTC(2027, 0, day)) });
    hub.down = true;
    site.register('AR-AAAAAAAA');
    assert.deepEqual([(await on(1))!.problem, (await ledgerStatus(site.env))!.waiting], ['github_not_reached', 1]);
    assert.equal(hub.mail.length, 0);
    await on(3);
    await on(4);
    assert.equal(hub.mail.length, 1);
    assert.match(hub.mail[0], /1 line is waiting/);
    assert.doesNotMatch(hub.mail[0], /AR-|—/);
    hub.down = false;
    hub.loseAnswer = true;
    assert.equal((await on(5))!.problem, 'github_not_reached');
    assert.equal((await on(6))!.problem, null);
    assert.equal(lines(hub.text).length, 1, 'the line whose answer was lost is not written twice');
  });

  it('stops and says so when someone changed the file, or it is gone', async () => {
    const [site, hub] = [registry(), pretendGitHub()];
    const write = () => writeLedger(site.env, { fetchImpl: hub.fetchImpl, wait });
    site.register('AR-AAAAAAAA');
    site.happens('AR-AAAAAAAA', 'transferred');
    await write();
    const good = hub.text!;
    hub.text = good.replace('AR-AAAAAAAA | Written', 'AR-BBBBBBBB | Written');
    site.register('AR-CCCCCCCC');
    assert.equal((await write())!.problem, 'ledger_changed');
    assert.equal(hub.writes, 1);
    assert.match(hub.mail[0], /stopped writing/);
    hub.text = null;
    assert.equal((await write())!.problem, 'ledger_got_shorter');
    hub.text = good;
    assert.equal((await write())!.problem, null);
    assert.equal(lines(hub.text).length, 3);
  });

  it('leaves a line somebody added on GitHub, and reads a file past 1 MB', async () => {
    const [site, hub] = [registry(), pretendGitHub()];
    site.register('AR-AAAAAAAA');
    await writeLedger(site.env, { fetchImpl: hub.fetchImpl, wait });
    hub.text += '2027-05-05 | AR-AAAAAAAA | Found again | in an attic\n';
    hub.big = true;
    site.happens('AR-AAAAAAAA', 'transferred');
    await writeLedger(site.env, { fetchImpl: hub.fetchImpl, wait });
    assert.deepEqual(lines(hub.text), ['AR-AAAAAAAA Written into the ledger', 'AR-AAAAAAAA Found again', 'AR-AAAAAAAA Passed to a new keeper']);
    assert.equal(await currentLedger(site.env, hub.fetchImpl), hub.text);
  });

  it('is asked after every change that worked, and never keeps the person waiting', async () => {
    const { env } = registry();
    const ask = async (method: string, status: number, settings: object = env) => {
      let later = 0;
      const answer = await onRequest({ request: { method }, env: settings, next: async () => new Response(null, { status }), waitUntil: () => { later += 1; } } as never);
      assert.equal(answer.status, status);
      return later;
    };
    const real = globalThis.fetch;
    globalThis.fetch = (async () => { throw new Error('no network in tests'); }) as never;
    try {
      assert.deepEqual([await ask('POST', 200), await ask('GET', 200), await ask('POST', 409), await ask('POST', 200, {})], [1, 0, 0, 0]);
      await new Promise((r) => setTimeout(r, 20));
    } finally { globalThis.fetch = real; }
  });
});
