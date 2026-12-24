/**
 * Launch day, the one table both sites wrote (canon/launch-plan.md, Stage 2).
 * The live site's own `inquiries` table must never let the preflight say
 * "Safe", and no request it kept may be lost on the way to version 2.
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { describe, it } from 'node:test';

import { clashes, columnsOf, planMigrations, safeToApply } from '../scripts/lib/migrationPlan.mjs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const files = readdirSync(new URL('../migrations', import.meta.url)).filter((f) => f.endsWith('.sql')).map((name) => ({ name, sql: read(`migrations/${name}`) }));

/** main's migrations/056_inquiries.sql, as merged on 16 December 2026 (507972b3). */
const LIVE_TABLE = `
CREATE TABLE IF NOT EXISTS inquiries (
  id TEXT PRIMARY KEY, created_at INTEGER NOT NULL, kind TEXT NOT NULL, name TEXT, email TEXT, message TEXT,
  piece_id TEXT, piece_title TEXT, piece_size TEXT, piece_options TEXT, piece_price TEXT, piece_availability TEXT,
  details TEXT, budget TEXT, location TEXT, email_status TEXT, email_error TEXT
);
CREATE INDEX IF NOT EXISTS idx_inquiries_created_at ON inquiries (created_at);`;

const schemaOf = (db) => db.prepare("SELECT type, name, tbl_name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%'").all();
const plan058 = (db) => {
  const plan = planMigrations(files, files.filter((f) => f.name !== '058_inquiries.sql').map((f) => f.name), schemaOf(db));
  return plan.find((p) => p.name === '058_inquiries.sql');
};

describe('launch day: the inquiries table both sites wrote', () => {
  it('reads the columns of a table, whatever sits between the brackets', () => {
    assert.deepEqual(columnsOf(`CREATE TABLE t (id TEXT PRIMARY KEY, -- a, b
      "kind" TEXT CHECK (kind IN ('a', 'b')), n INTEGER DEFAULT (unixepoch()), UNIQUE (id, kind), CHECK (n > 0))`), ['id', 'kind', 'n']);
  });

  it('stops the run when the live table is there, and says what to do', () => {
    const db = new DatabaseSync(':memory:');
    db.exec(LIVE_TABLE);
    const step = plan058(db);
    assert.equal(step.state, 'clash');
    assert.match(step.action, /^stop: table inquiries is there in another shape \(no door, .*launch-inquiries-carry-over\.md/);
    assert.equal(safeToApply([step]), false);
    assert.throws(() => db.exec(read('migrations/058_inquiries.sql')), /no such column: status/);
  });

  it('says nothing of the kind when version 2’s own table is there, or none is', () => {
    const db = new DatabaseSync(':memory:');
    assert.equal(plan058(db).state, 'missing');
    db.exec(read('migrations/058_inquiries.sql'));
    assert.equal(plan058(db).state, 'by hand');
    assert.deepEqual(clashes(read('migrations/058_inquiries.sql'), schemaOf(db)), []);
  });

  it('carries every request over, once, and keeps the old table', () => {
    const db = new DatabaseSync(':memory:');
    db.exec(LIVE_TABLE);
    const keep = db.prepare('INSERT INTO inquiries (id, created_at, kind, name, email, message, piece_id, piece_size, piece_options, details, budget, location, email_status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)');
    keep.run('0A1B2C3D-0000-4000-8000-000000000001', 1798000000123, 'purchase', 'Test One', 'one@example.test', null, 'UL-102', '48 in', 'Light, Stand', JSON.stringify({ timeline: null }), null, 'Lisbon', 'sent');
    keep.run('0a1b2c3d-0000-4000-8000-000000000002', 1798000001999, 'commission', null, null, 'A room.', null, null, null, 'not json', '$5,000', null, 'failed');

    db.exec(read('scripts/v2/launch-inquiries-1-move-aside.sql'));
    assert.equal(plan058(db).state, 'missing', 'the way is clear');
    db.exec(read('migrations/058_inquiries.sql'));
    db.exec(read('scripts/v2/launch-inquiries-2-carry-over.sql'));
    db.exec(read('scripts/v2/launch-inquiries-2-carry-over.sql'));

    const rows = db.prepare('SELECT * FROM inquiries ORDER BY created_at').all();
    assert.equal(rows.length, 2);
    for (const row of rows) assert.match(row.id, /^inq_[0-9a-f]{1,32}$/, 'the studio screen can mark it');
    assert.deepEqual([rows[0].door, rows[0].work_id, rows[0].size, rows[0].emailed, rows[0].created_at], ['original', 'UL-102', '48 in', 1, 1798000000]);
    assert.deepEqual(JSON.parse(rows[0].answers_json), { location: 'Lisbon', purchaseAddOns: 'Light, Stand' });
    assert.deepEqual([rows[1].door, rows[1].name, rows[1].emailed], ['inquire', '', 0]);
    assert.deepEqual(JSON.parse(rows[1].answers_json), { vision: 'A room.', budget: '$5,000' });
    assert.equal(db.prepare('SELECT count(*) AS n FROM inquiries_before_v2').get().n, 2);
  });
});
