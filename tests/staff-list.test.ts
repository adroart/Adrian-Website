// The shared staff list: the one admin-authority helper (env admins, table
// admins, "Lights only" rows, unverified emails, removed rows, read failure)
// and the admin API (add, add again, remove, validation, self-lockout).
//
// Run: npx tsx --test --experimental-test-module-mocks tests/staff-list.test.ts

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { after, describe, it, mock } from 'node:test';

let CURRENT_ADMIN: { userId: string; email: string } | null = null;
mock.module('../functions/api/_lib/auth.js', {
  namedExports: {
    requireAdmin: async () => (CURRENT_ADMIN
      ? { ...CURRENT_ADMIN }
      : new Response(JSON.stringify({ ok: false, error: 'forbidden' }), { status: 403 })),
  },
});
const staff = await import('../functions/api/_lib/staff.js');
const { onRequest } = await import('../functions/api/admin/staff.js');

after(() => { mock.reset(); });

const MIGRATION = readFileSync(new URL('../migrations/054_staff_members.sql', import.meta.url), 'utf8');

function d1(database: DatabaseSync) {
  const prepare = (sql: string) => {
    let values: SQLInputValue[] = [];
    const statement = {
      bind(...next: SQLInputValue[]) { values = next; return statement; },
      async first() { return database.prepare(sql).get(...values) ?? null; },
      async all() { return { results: database.prepare(sql).all(...values) }; },
      async run() {
        const result = database.prepare(sql).run(...values);
        return { success: true, meta: { changes: Number(result.changes) } };
      },
    };
    return statement;
  };
  return { prepare };
}

function env(withTable = true, adminEmails = 'artist@example.com, Second@Example.com') {
  const database = new DatabaseSync(':memory:');
  if (withTable) database.exec(MIGRATION);
  return { database, env: { DB: d1(database), ADMIN_EMAILS: adminEmails } };
}

const insert = (database: DatabaseSync, email: string, role: string, removedAt: number | null = null) => database
  .prepare('INSERT INTO staff_members (email, role, added_by, added_at, removed_at) VALUES (?, ?, ?, ?, ?)')
  .run(email, role, 'artist@example.com', 1000, removedAt);

describe('migration 054', () => {
  it('is IF NOT EXISTS, so it can run twice', () => {
    const { database } = env();
    database.exec(MIGRATION);
    assert.match(MIGRATION, /CREATE TABLE IF NOT EXISTS staff_members/);
  });
  it('refuses a role other than admin or worker', () => {
    const { database } = env();
    assert.throws(() => insert(database, 'x@example.com', 'owner'));
  });
});

describe('isAdminEmail', () => {
  it('lets an env admin in, case and spacing ignored, with no table at all', async () => {
    const { env: e } = env(false);
    assert.equal(await staff.isAdminEmail(e, ' SECOND@example.com ', true), true);
  });
  it('lets a verified live admin row in', async () => {
    const { database, env: e } = env();
    insert(database, 'helper@example.com', 'admin');
    assert.equal(await staff.isAdminEmail(e, 'Helper@Example.com', true), true);
  });
  it('does not let a Lights only row into the art admin', async () => {
    const { database, env: e } = env();
    insert(database, 'worker@example.com', 'worker');
    assert.equal(await staff.isAdminEmail(e, 'worker@example.com', true), false);
  });
  it('does not trust an unverified email, even an env admin', async () => {
    const { database, env: e } = env();
    insert(database, 'helper@example.com', 'admin');
    assert.equal(await staff.isAdminEmail(e, 'helper@example.com', false), false);
    assert.equal(await staff.isAdminEmail(e, 'artist@example.com', undefined), false);
  });
  it('does not count a removed row', async () => {
    const { database, env: e } = env();
    insert(database, 'gone@example.com', 'admin', 5000);
    assert.equal(await staff.isAdminEmail(e, 'gone@example.com', true), false);
  });
  it('grants nothing when the read fails, and env admins still work', async () => {
    const broken = {
      ADMIN_EMAILS: 'artist@example.com',
      DB: { prepare() { throw new Error('d1 down'); } },
    };
    assert.equal(await staff.isAdminEmail(broken, 'helper@example.com', true), false);
    assert.equal(await staff.isAdminEmail(broken, 'artist@example.com', true), true);
  });
  it('grants nothing when the table is missing', async () => {
    const { env: e } = env(false);
    assert.equal(await staff.isAdminEmail(e, 'helper@example.com', true), false);
  });
});

function call(e: object, method: string, body?: unknown) {
  return onRequest({
    request: new Request('https://example.com/api/admin/staff', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    env: e,
  } as never);
}
const json = async (response: Response) => response.json() as Promise<Record<string, any>>;

describe('/api/admin/staff', () => {
  it('is admin only', async () => {
    CURRENT_ADMIN = null;
    const { env: e } = env();
    assert.equal((await call(e, 'GET')).status, 403);
    assert.equal((await call(e, 'POST', { email: 'a@b.co', role: 'admin' })).status, 403);
  });

  it('lists fixed entries and live rows only', async () => {
    CURRENT_ADMIN = { userId: 'u1', email: 'artist@example.com' };
    const { database, env: e } = env();
    insert(database, 'helper@example.com', 'admin');
    insert(database, 'gone@example.com', 'worker', 9);
    const body = await json(await call(e, 'GET'));
    assert.deepEqual(body.fixed, ['artist@example.com', 'second@example.com']);
    assert.deepEqual(body.staff.map((r: any) => [r.email, r.role]), [['helper@example.com', 'admin']]);
  });

  it('adds trimmed lowercase, and adding again clears removal and updates the role', async () => {
    CURRENT_ADMIN = { userId: 'u1', email: 'artist@example.com' };
    const { database, env: e } = env();
    const added = await call(e, 'POST', { email: '  New.Person@Example.COM ', role: 'worker' });
    assert.equal(added.status, 200);
    const row: any = database.prepare('SELECT * FROM staff_members').get();
    assert.equal(row.email, 'new.person@example.com');
    assert.equal(row.role, 'worker');
    assert.equal(row.added_by, 'artist@example.com');
    assert.equal(row.removed_at, null);
    assert.equal(typeof row.added_at, 'number');

    assert.equal((await call(e, 'DELETE', { email: 'new.person@example.com' })).status, 200);
    const removed: any = database.prepare('SELECT * FROM staff_members').get();
    assert.equal(typeof removed.removed_at, 'number');
    assert.equal(((await json(await call(e, 'GET'))).staff).length, 0);

    assert.equal((await call(e, 'POST', { email: 'new.person@example.com', role: 'admin' })).status, 200);
    const again: any = database.prepare('SELECT * FROM staff_members').get();
    assert.equal(again.role, 'admin');
    assert.equal(again.removed_at, null);
    assert.equal((database.prepare('SELECT COUNT(*) AS n FROM staff_members').get() as any).n, 1);
  });

  it('validates email, role and body', async () => {
    CURRENT_ADMIN = { userId: 'u1', email: 'artist@example.com' };
    const { env: e } = env();
    assert.equal((await json(await call(e, 'POST', { email: 'nope', role: 'admin' }))).error, 'invalid_email');
    assert.equal((await json(await call(e, 'POST', { email: 'a@b.co', role: 'owner' }))).error, 'invalid_role');
    assert.equal((await json(await call(e, 'DELETE', {}))).error, 'invalid_email');
    assert.equal((await call(e, 'PUT')).status, 405);
  });

  it('answers not_found when removing someone who is not on the list', async () => {
    CURRENT_ADMIN = { userId: 'u1', email: 'artist@example.com' };
    const { env: e } = env();
    assert.equal((await call(e, 'DELETE', { email: 'nobody@example.com' })).status, 404);
  });

  it('stops a table admin removing or demoting themselves, but not an env admin', async () => {
    const { database, env: e } = env();
    insert(database, 'helper@example.com', 'admin');
    CURRENT_ADMIN = { userId: 'u2', email: 'helper@example.com' };
    assert.equal((await json(await call(e, 'DELETE', { email: 'Helper@example.com' }))).error, 'would_lock_yourself_out');
    assert.equal((await json(await call(e, 'POST', { email: 'helper@example.com', role: 'worker' }))).error, 'would_lock_yourself_out');
    assert.equal((database.prepare('SELECT removed_at FROM staff_members').get() as any).removed_at, null);
    assert.equal((await call(e, 'POST', { email: 'helper@example.com', role: 'admin' })).status, 200);

    CURRENT_ADMIN = { userId: 'u1', email: 'artist@example.com' };
    insert(database, 'artist@example.com', 'worker');
    assert.equal((await call(e, 'DELETE', { email: 'artist@example.com' })).status, 200);
  });

  it('reports a database failure without leaking detail', async () => {
    CURRENT_ADMIN = { userId: 'u1', email: 'artist@example.com' };
    const { env: e } = env(false);
    const response = await call(e, 'GET');
    assert.equal(response.status, 500);
    assert.equal((await json(response)).error, 'staff_unavailable');
  });
});
