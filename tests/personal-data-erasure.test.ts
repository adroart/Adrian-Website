import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { after, before, describe, it, mock } from 'node:test';

// Erasing what a person sent (migration 060; canon/system-audit.md finding 9).

let sessionData: unknown = null;
before(() => {
  mock.module('../lib/account/auth.server.js', {
    namedExports: { createAuth: () => ({ api: { getSession: async () => sessionData } }) },
  });
});
after(() => mock.reset());

const NOW = '2026-12-16T06:00:00.000Z';
const ORIGIN = 'https://adrianrasmussen.com';
const migrationsDir = new URL('../migrations/', import.meta.url);
const names = readdirSync(migrationsDir).filter((name) => name.endsWith('.sql')).sort();

function fixture({ erasures = true } = {}) {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  for (const name of names) {
    if (!erasures && name.startsWith('060_')) continue;
    db.exec(readFileSync(new URL(name, migrationsDir), 'utf8'));
  }
  const objects = new Map<string, Uint8Array>();
  const prepare = (sql: string) => {
    let values: SQLInputValue[] = [];
    return {
      bind(...next: SQLInputValue[]) { values = next; return this; },
      get sql() { return sql; },
      get values() { return values; },
      async first() { return db.prepare(sql).get(...values) || null; },
      async all() { return { results: db.prepare(sql).all(...values) }; },
      async run() { return { success: true, meta: { changes: Number(db.prepare(sql).run(...values).changes) } }; },
    };
  };
  const DB = {
    prepare,
    async batch(statements: Array<{ sql: string; values: SQLInputValue[] }>) {
      db.exec('BEGIN');
      try {
        const out = statements.map((s) => ({ success: true, meta: { changes: Number(db.prepare(s.sql).run(...s.values).changes) } }));
        db.exec('COMMIT');
        return out;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
  const bucket = {
    async put(key: string, bytes: Uint8Array) { objects.set(key, bytes); return { key }; },
    async get(key: string) { const b = objects.get(key); return b ? { body: b } : null; },
    async delete(key: string) { objects.delete(key); },
  };
  const env = { DB, ARTWORK_REGISTRY_BACKUP: bucket, ADMIN_EMAILS: 'artist@example.com', REGISTRY_STEP_UP_SECRET: 's'.repeat(40) };
  return { db, objects, env: env as any };
}

const jpeg = (seed: number) => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, seed, 1, 2, 3]);

async function seedDoor(env: any, address = '203.0.113.9', photos = [jpeg(1), jpeg(2)]) {
  const { keepDoorRequest, normalizeDoorRequest } = await import('../functions/api/_lib/caretakerDoor.js');
  const kept = await keepDoorRequest(env, normalizeDoorRequest({
    name: 'Mara Lind', email: 'mara@example.com', story: 'It hung in my mother\'s kitchen.',
    pieceTitle: 'The blue one', livesCity: 'Lisbon', cameWhen: '2014', cameWhere: 'Santa Cruz',
  }), { address, photos, now: NOW });
  return kept.id as string;
}

describe('erasing what a person sent', () => {
  it('blanks a door request, removes its photographs, and records that it happened', async () => {
    const { db, objects, env } = fixture();
    const { erasePersonalData } = await import('../functions/api/_lib/personalDataErasure.js');
    const id = await seedDoor(env);
    assert.equal(objects.size, 2);
    assert.throws(() => db.exec(`UPDATE caretaker_door_requests SET requester_name = 'x' WHERE id = '${id}'`), /kept as it was sent/);

    const result = await erasePersonalData(env, { kind: 'door_request', id, reason: 'They asked by email.', erasedBy: 'user-1', now: NOW });
    assert.equal(result.erased, true);
    assert.equal(result.photosRemoved, 2);
    assert.equal(objects.size, 0);
    const everything = JSON.stringify([
      db.prepare('SELECT * FROM caretaker_door_requests').all(),
      db.prepare('SELECT * FROM caretaker_door_request_details').all(),
      db.prepare('SELECT * FROM personal_data_erasures').all(),
    ]);
    for (const word of ['Mara', 'mara@example.com', 'kitchen', 'blue one', 'Lisbon', 'Santa Cruz']) {
      assert.ok(!everything.includes(word), `${word} is gone`);
    }
    assert.equal((db.prepare('SELECT COUNT(*) AS n FROM caretaker_door_requests').get() as any).n, 1, 'the row stays');

    const again = await erasePersonalData(env, { kind: 'door_request', id, reason: 'Again.', erasedBy: 'user-1', now: NOW });
    assert.equal(again.replayed, true);
    // Even erased, a request can never become a different request.
    assert.throws(() => db.exec(`UPDATE caretaker_door_requests SET artwork_id = 'UL-100' WHERE id = '${id}'`), /kept as it was sent/);
    assert.throws(() => db.exec('DELETE FROM personal_data_erasures'), /permanent/);
  });

  it('keeps a photograph another request still carries', async () => {
    const { objects, env } = fixture();
    const { erasePersonalData } = await import('../functions/api/_lib/personalDataErasure.js');
    const first = await seedDoor(env, '203.0.113.9', [jpeg(7)]);
    await seedDoor(env, '203.0.113.10', [jpeg(7)]);
    const result = await erasePersonalData(env, { kind: 'door_request', id: first, reason: 'Asked.', erasedBy: 'user-1', now: NOW });
    assert.equal(result.photosRemoved, 0);
    assert.equal(objects.size, 1);
  });

  it('blanks an inquiry and keeps its row and status', async () => {
    const { db, env } = fixture();
    const { erasePersonalData } = await import('../functions/api/_lib/personalDataErasure.js');
    db.exec(`INSERT INTO inquiries (id, door, answers_json, held_json, name, email, status)
      VALUES ('inq_abc123', 'personal', '{"vision":"a piece for my late father"}', '["UL-100"]', 'Jon Vale', 'jon@example.com', 'replied')`);
    await erasePersonalData(env, { kind: 'inquiry', id: 'inq_abc123', reason: 'Asked.', erasedBy: 'user-1', now: NOW });
    const row: any = db.prepare('SELECT * FROM inquiries').get();
    assert.equal(row.status, 'replied');
    assert.ok(!JSON.stringify(row).match(/Jon|jon@|father|UL-100/));
  });

  it('refuses quietly before migration 060, for an unknown row, and without the unlock', async () => {
    const { erasePersonalData } = await import('../functions/api/_lib/personalDataErasure.js');
    const bare = fixture({ erasures: false });
    const id = await seedDoor(bare.env);
    await assert.rejects(erasePersonalData(bare.env, { kind: 'door_request', id, reason: 'Asked.', erasedBy: 'u', now: NOW }), /erase_not_ready/);
    assert.ok(JSON.stringify(bare.db.prepare('SELECT * FROM caretaker_door_requests').all()).includes('Mara'));

    const { env } = fixture();
    await assert.rejects(erasePersonalData(env, { kind: 'inquiry', id: 'inq_none', reason: 'Asked.', erasedBy: 'u', now: NOW }), /not_found/);

    sessionData = { session: { id: 'session-1' }, user: { id: 'user-1', email: 'artist@example.com', emailVerified: true } };
    const { onRequest } = await import('../functions/api/admin/erasures.js');
    const { createRegistryUnlockToken } = await import('../functions/api/_lib/admin.js');
    const token = await createRegistryUnlockToken(env, { userId: 'user-1', email: 'artist@example.com', session: { id: 'session-1' } });
    const doorId = await seedDoor(env);
    const call = (cookie: string) => onRequest({
      env,
      request: new Request(`${ORIGIN}/api/admin/erasures`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: ORIGIN, Cookie: cookie },
        body: JSON.stringify({ kind: 'door_request', id: doorId, reason: 'They asked.' }),
      }),
    } as any);
    assert.equal((await call('better-auth.session_token=t')).status, 403);
    assert.equal((await call(`better-auth.session_token=t; registry_unlock=${token}`)).status, 201);
  });
});
