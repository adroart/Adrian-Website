import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import {
  LEFT_OUT, lock, lockDatabase, lockFile, lockedHeader, openDatabase, openFile, readWholeCopy, restoreSql, unlock,
  type CopyDatabase,
} from '../utils/wholeCopy';
import { COPIED_BUCKETS } from '../functions/api/_lib/safeCopies.js';

const KEY = { key: Buffer.alloc(32, 7).toString('base64'), keyId: 'test-1' };
const root = new URL('../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), 'utf8');

/** node:sqlite behind the two D1 calls the copy uses. */
function d1(db: DatabaseSync): CopyDatabase {
  const prepare = (sql: string) => ({ all: async () => ({ results: db.prepare(sql).all() as Record<string, unknown>[] }) });
  return { prepare, batch: (list) => Promise.all(list.map((s) => s.all())) };
}

function migrated() {
  const db = new DatabaseSync(':memory:');
  for (const name of readdirSync(new URL('migrations', root)).filter((f) => f.endsWith('.sql')).sort()) db.exec(read(`migrations/${name}`));
  return db;
}

const tablesOf = (db: DatabaseSync) => (db.prepare(
  "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\' ORDER BY name").all() as { name: string }[]).map((r) => r.name);
const shapeOf = (db: DatabaseSync) => db.prepare(
  "SELECT type, name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite\\_%' ESCAPE '\\' ORDER BY type, name").all();

/** One row in every table, with the guards and references off: this tests the copy, not the rules. */
function fill(db: DatabaseSync) {
  db.exec('PRAGMA foreign_keys = OFF; PRAGMA ignore_check_constraints = ON;');
  const triggers = db.prepare("SELECT name, sql FROM sqlite_master WHERE type = 'trigger' ORDER BY rowid").all() as { name: string; sql: string }[];
  for (const t of triggers) db.exec(`DROP TRIGGER "${t.name}"`);
  for (const table of tablesOf(db)) {
    if (db.prepare(`SELECT count(*) AS n FROM "${table}"`).get()!.n) continue;
    const columns = db.prepare(`PRAGMA table_info("${table}")`).all() as { name: string; type: string }[];
    const values = columns.map((c, i) => (/INT|REAL|NUM/i.test(c.type) ? i + 1 : `it's "${table}"\n; -- ${c.name} é 木`));
    db.prepare(`INSERT INTO "${table}" (${columns.map((c) => `"${c.name}"`).join(',')}) VALUES (${columns.map(() => '?').join(',')})`).run(...values);
  }
  for (const t of triggers) db.exec(t.sql);
}

describe('the whole copy', () => {
  it('keeps every table there is, except the few excused by name with a reason', async () => {
    const db = migrated();
    fill(db);
    const copy = await readWholeCopy(d1(db));
    const all = tablesOf(db);
    assert.ok(all.length > 110);
    for (const table of all) {
      if (table in LEFT_OUT) {
        assert.ok(!(table in copy.tables), `${table} should be left out`);
        assert.ok(LEFT_OUT[table].length > 20);
      } else assert.ok(copy.tables[table]?.rows.length > 0, `${table} was not copied`);
    }
    // Only fleeting things may be excused. Adding to this list is a decision: say why in LEFT_OUT.
    assert.deepEqual(Object.keys(LEFT_OUT).sort(),
      ['artwork_contributor_invite_rate_limits', 'rate_limit_hits', 'session', 'verification']);
    for (const table of Object.keys(LEFT_OUT)) assert.ok(all.includes(table), `${table} no longer exists`);
  });

  it('keeps a table nobody told it about', async () => {
    const db = migrated();
    db.exec("CREATE TABLE invented_tomorrow (words TEXT); INSERT INTO invented_tomorrow VALUES ('kept')");
    assert.deepEqual((await readWholeCopy(d1(db))).tables.invented_tomorrow, { columns: ['words'], rows: [['kept']] });
  });

  it('covers every store of files the site is given', () => {
    const live = read('wrangler.toml').split('[env.preview]')[0];
    const named = [...`${live}\n${read('wrangler.media.toml')}`.matchAll(/\[\[r2_buckets\]\]\s*\nbinding = "([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual([...new Set(named)].sort(), Object.values(COPIED_BUCKETS).map((b) => b.binding).sort());
    assert.equal([...live.matchAll(/\[\[d1_databases\]\]/g)].length, 1, 'a second database would need copying too');
    assert.equal(COPIED_BUCKETS.private.open, false);
  });

  it('comes back identical in an empty database, guards included, and through the lock', async () => {
    const db = migrated();
    fill(db);
    db.exec(`CREATE TABLE odd (a REAL, b BLOB, c TEXT, d INTEGER);`);
    db.prepare('INSERT INTO odd VALUES (?, ?, ?, ?)').run(1.5e-7, new Uint8Array([0, 255, 39]), 'zero\0inside', null);
    const copy = await openDatabase(await lockDatabase(await readWholeCopy(d1(db)), KEY), KEY);
    const back = new DatabaseSync(':memory:');
    back.exec(restoreSql(copy));
    assert.deepEqual(shapeOf(back), shapeOf(db));
    for (const table of tablesOf(db)) {
      const rows = (one: DatabaseSync) => one.prepare(`SELECT * FROM "${table}"`).all();
      assert.deepEqual(rows(back), table in LEFT_OUT ? [] : rows(db), table);
    }
    assert.deepEqual(
      back.prepare('SELECT name, seq FROM sqlite_sequence ORDER BY name').all().filter((r) => !(String(r.name) in LEFT_OUT)),
      db.prepare('SELECT name, seq FROM sqlite_sequence ORDER BY name').all().filter((r) => !(String(r.name) in LEFT_OUT)));
  });

  it('refuses a copy whose tables changed while it was read', async () => {
    const db = migrated();
    const real = d1(db);
    await assert.rejects(readWholeCopy({ ...real, batch: (list) => { db.exec('CREATE TABLE late (x)'); return real.batch(list); } }), /schema_moved/);
  });

  it('shows nothing of what is inside, and opens only whole and with its own key', async () => {
    const locked = await lockFile({ key: 'doors/secret-name.jpg', type: 'image/jpeg', bytes: new Uint8Array([1, 2, 10, 3]) }, KEY);
    assert.doesNotMatch(Buffer.from(locked).toString('latin1'), /secret-name|jpeg/);
    assert.deepEqual(await openFile(locked, KEY), { key: 'doors/secret-name.jpg', type: 'image/jpeg', bytes: new Uint8Array([1, 2, 10, 3]) });
    await assert.rejects(unlock(locked, { ...KEY, keyId: 'other' }), /copy_other_key/);
    await assert.rejects(unlock(locked, { ...KEY, key: Buffer.alloc(32, 8).toString('base64') }), /copy_cannot_open/);
    const bent = locked.slice(); bent[bent.length - 1] ^= 1;
    await assert.rejects(unlock(bent, KEY), /copy_cannot_open/);
    const relabelled = Buffer.from(Buffer.from(locked).toString('latin1').replace('"what":"file"', '"what":"database"'), 'latin1');
    assert.equal(lockedHeader(relabelled).header.what, 'database');
    await assert.rejects(openDatabase(relabelled, KEY), /copy_cannot_open/);
    assert.throws(() => lockedHeader(new TextEncoder().encode('{"kind":"x"}\n')), /not_a_locked_copy/);
    await assert.rejects(lock('file', new Uint8Array(1), { key: 'short', keyId: 'x' }), /copy_key_invalid/);
  });
});
