import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, describe, it, mock } from 'node:test';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import { FULL_ARCHIVE } from '../data/mockData.ts';
import { availabilityFor, hasAvailableOriginal, parsePublicOriginals, sizesOf, type PublicOriginal } from '../utils/originals.ts';
import { FIXTURE_UL48_ORIGINALS } from './fixtures/artExperience.ts';

mock.module('../functions/api/_lib/auth.js', {
  namedExports: {
    requireAdmin: async (request: Request) => {
      const email = request.headers.get('X-Test-Admin');
      return email
        ? { email }
        : new Response(JSON.stringify({ ok: false, error: 'unauthorized' }), { status: 401 });
    },
  },
});
after(() => mock.reset());

const ul102 = FULL_ARCHIVE.find((art) => art.id === 'UL-102')!;

/** Fixture B mapped onto the real UL-102 record so the selector sees real sizes. */
const fixtureRows: PublicOriginal[] = FIXTURE_UL48_ORIGINALS.map((o) => ({
  id: o.id,
  artworkId: 'UL-102',
  size: o.size,
  status: o.status === 'uncertain' ? 'reserved' : (o.status as PublicOriginal['status']),
  dispatchRegion: null,
}));

describe('availabilityFor (T01)', () => {
  it('shows only the counted 90 cm original as available, and 29 and 58 cm as made to order', () => {
    assert.deepEqual(sizesOf(ul102), ['29 cm', '58 cm', '90 cm']);
    assert.equal(availabilityFor(ul102, '90 cm', fixtureRows).kind, 'available');
    assert.equal(availabilityFor(ul102, '90 cm', fixtureRows).label, 'Original available now');
    assert.equal(availabilityFor(ul102, '29 cm', fixtureRows).kind, 'made_to_order');
    assert.equal(availabilityFor(ul102, '58 cm', fixtureRows).kind, 'made_to_order');
  });

  it('never says available without a counted row, even when the catalogue says in stock', () => {
    assert.equal(availabilityFor(ul102, '90 cm', []).kind, 'confirm');
    assert.equal(availabilityFor(ul102, '90 cm', null).kind, 'confirm');
    assert.equal(availabilityFor(ul102, '90 cm', null).label, 'Confirm availability');
  });

  it('after the available one sells, the collected one does not make the size read as available', () => {
    const sold = fixtureRows.map((o) => (o.id === 'FIXTURE-UL48-ready' ? { ...o, status: 'collected' as const } : o));
    assert.equal(availabilityFor(ul102, '90 cm', sold).kind, 'confirm');
    assert.equal(hasAvailableOriginal('UL-102', sold), false);
    assert.equal(hasAvailableOriginal('UL-102', fixtureRows), true);
  });

  it('says reserved when the only counted original is on hold', () => {
    const held: PublicOriginal[] = [{ id: 'x', artworkId: 'UL-102', size: '90 cm', status: 'reserved', dispatchRegion: null }];
    assert.equal(availabilityFor(ul102, '90 cm', held).label, 'Reserved');
  });

  it('describes a sold one-of-a-kind work as in a private collection', () => {
    const sold = FULL_ARCHIVE.find((art) => art.availability === 'SOLD' && !art.sizeVariants?.length);
    if (sold) assert.equal(availabilityFor(sold, 'one size', []).label, 'In a private collection');
  });

  it('drops malformed and withdrawn rows from the public feed', () => {
    assert.equal(parsePublicOriginals('nope'), null);
    assert.deepEqual(parsePublicOriginals([{ id: 'a', artworkId: 'UL-102', size: '90 cm', status: 'withdrawn' }, { id: 1 }]), []);
  });
});

function d1() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../migrations/053_physical_originals.sql', import.meta.url), 'utf8'));
  return {
    db,
    DB: {
      prepare(sql: string) {
        let values: SQLInputValue[] = [];
        const statement = {
          bind(...bound: SQLInputValue[]) { values = bound; return statement; },
          first() { return db.prepare(sql).get(...values) ?? null; },
          all() { return { results: db.prepare(sql).all(...values) }; },
          run() { db.prepare(sql).run(...values); return { success: true }; },
        };
        return statement;
      },
    },
  };
}

const call = (handler: any, env: any, method: string, path: string, body?: unknown, admin = true) =>
  handler({
    env,
    request: new Request(`https://example.test${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(admin ? { 'X-Test-Admin': 'studio@example.test' } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  });

describe('originals API', () => {
  it('lets the studio add and update a count, and shows the public only safe fields', async () => {
    const { onRequest: admin } = await import('../functions/api/admin/originals.js');
    const { onRequestGet: publicGet } = await import('../functions/api/originals.js');
    const { DB } = d1();
    const env = { DB };

    assert.equal((await call(admin, env, 'GET', '/api/admin/originals', undefined, false)).status, 401);
    assert.equal((await call(admin, env, 'POST', '/api/admin/originals', { artworkId: 'NOPE', size: '90 cm', status: 'available' })).status, 400);
    assert.equal((await call(admin, env, 'POST', '/api/admin/originals', { artworkId: 'UL-102', size: '91 cm', status: 'available' })).status, 400);

    const created = await call(admin, env, 'POST', '/api/admin/originals', {
      artworkId: 'UL-102', size: '90 cm', status: 'available', dispatchRegion: 'Bali', note: 'shelf B, private',
    });
    assert.equal(created.status, 201);
    const { original } = await created.json();
    assert.match(original.id, /^po_[0-9a-f]{18}$/);
    assert.equal(original.confirmedBy, 'studio@example.test');

    let feed = await (await publicGet({ env, request: new Request('https://example.test/api/originals?artwork=UL-102') })).json();
    assert.deepEqual(feed.originals, [{ id: original.id, artworkId: 'UL-102', size: '90 cm', status: 'available', dispatchRegion: 'Bali' }]);
    assert.equal(JSON.stringify(feed).includes('shelf B'), false);
    assert.equal(JSON.stringify(feed).includes('studio@'), false);

    const sold = await call(admin, env, 'PATCH', '/api/admin/originals', { id: original.id, status: 'collected' });
    assert.equal((await sold.json()).original.status, 'collected');
    await call(admin, env, 'PATCH', '/api/admin/originals', { id: original.id, status: 'withdrawn' });
    feed = await (await publicGet({ env, request: new Request('https://example.test/api/originals') })).json();
    assert.deepEqual(feed.originals, []);
  });

  it('fails closed when the table cannot be read', async () => {
    const { onRequestGet: publicGet } = await import('../functions/api/originals.js');
    const broken = { DB: { prepare() { throw new Error('no such table'); } } };
    const res = await publicGet({ env: broken, request: new Request('https://example.test/api/originals') });
    assert.equal(res.status, 503);
    assert.equal((await res.json()).ok, false);
  });
});

describe('stock meets the registry (migration 061)', () => {
  const registry = (db: DatabaseSync) => {
    db.exec(`CREATE TABLE keeper_pieces (id TEXT PRIMARY KEY, piece_id TEXT NOT NULL, edition_number INTEGER NOT NULL DEFAULT 0,
      keeper_user_id TEXT, registered_at TEXT, released_at TEXT);
      INSERT INTO keeper_pieces VALUES ('kp-one', 'UL-102', 1, 'user-secret', '2026-12-01T00:00:00Z', NULL);
      INSERT INTO keeper_pieces VALUES ('kp-other', 'UL-101', 1, NULL, '2026-12-02T00:00:00Z', NULL);`);
  };
  const add = async (admin: any, env: any) =>
    (await (await call(admin, env, 'POST', '/api/admin/originals', { artworkId: 'UL-102', size: '90 cm', status: 'available' })).json()).original;

  it('answers not ready before the migration and changes nothing', async () => {
    const { onRequest: admin } = await import('../functions/api/admin/originals.js');
    const { db, DB } = d1();
    registry(db);
    const env = { DB };
    const original = await add(admin, env);
    const res = await call(admin, env, 'PATCH', '/api/admin/originals', { id: original.id, keeperPieceId: 'kp-one' });
    assert.equal(res.status, 409);
    assert.equal((await res.json()).error, 'stock_link_not_ready');
    const list = await (await call(admin, env, 'GET', '/api/admin/originals')).json();
    assert.equal(list.originals[0].status, 'available');
    assert.equal(list.linkReady, false);
  });

  it('links a counted original to its registered piece, marks it collected, and never says who', async () => {
    const { onRequest: admin } = await import('../functions/api/admin/originals.js');
    const { onRequestGet: publicGet } = await import('../functions/api/originals.js');
    const { db, DB } = d1();
    registry(db);
    db.exec(readFileSync(new URL('../migrations/061_original_registry_link.sql', import.meta.url), 'utf8'));
    const env = { DB };
    const first = await add(admin, env);
    const second = await add(admin, env);

    let list = await (await call(admin, env, 'GET', '/api/admin/originals')).json();
    assert.equal(list.linkReady, true);
    assert.deepEqual(list.registered.map((p: any) => [p.keeperPieceId, p.artworkId, p.number, p.held]), [
      ['kp-other', 'UL-101', 1, false],
      ['kp-one', 'UL-102', 1, true],
    ]);
    assert.equal(JSON.stringify(list).includes('user-secret'), false);

    assert.equal((await call(admin, env, 'PATCH', '/api/admin/originals', { id: first.id, keeperPieceId: 'kp-nope' })).status, 404);
    const wrong = await call(admin, env, 'PATCH', '/api/admin/originals', { id: first.id, keeperPieceId: 'kp-other' });
    assert.equal((await wrong.json()).error, 'piece_is_another_artwork');
    assert.equal((await call(admin, env, 'PATCH', '/api/admin/originals', { id: first.id, keeperPieceId: 7 })).status, 400);

    const linked = await (await call(admin, env, 'PATCH', '/api/admin/originals', { id: first.id, keeperPieceId: 'kp-one' })).json();
    assert.equal(linked.original.keeperPieceId, 'kp-one');
    assert.equal(linked.original.status, 'collected');

    const twice = await call(admin, env, 'PATCH', '/api/admin/originals', { id: second.id, keeperPieceId: 'kp-one' });
    assert.equal(twice.status, 409);
    assert.equal((await twice.json()).error, 'piece_already_linked');

    const feed = await (await publicGet({ env, request: new Request('https://example.test/api/originals?artwork=UL-102') })).json();
    assert.deepEqual(feed.originals.map((o: any) => o.status).sort(), ['available', 'collected']);
    assert.equal(JSON.stringify(feed).includes('kp-one'), false);

    const undone = await (await call(admin, env, 'PATCH', '/api/admin/originals', { id: first.id, keeperPieceId: null, status: 'available' })).json();
    assert.equal(undone.original.keeperPieceId, null);
    assert.equal(undone.original.status, 'available');
  });
});
