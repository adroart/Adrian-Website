import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

import { hasObject, parseMigration, planMigrations, safeToApply, strayJournalRows } from '../scripts/lib/migrationPlan.mjs';

const files = readdirSync('migrations').filter((f) => f.endsWith('.sql')).map((name) => ({ name, sql: readFileSync(`migrations/${name}`, 'utf8') }));
const file = (name) => files.find((f) => f.name === name);

/** A schema holding everything the given files make. */
function schemaOf(list) {
  const rows = [];
  for (const f of list) {
    for (const o of parseMigration(f.sql).objects) {
      if (o.type === 'column') {
        const t = rows.find((r) => r.type === 'table' && r.name === o.table) ?? rows[rows.push({ type: 'table', name: o.table, sql: `CREATE TABLE ${o.table} (id TEXT)` }) - 1];
        t.sql = t.sql.replace(/\)$/, `, ${o.name} TEXT )`);
      } else if (!rows.some((r) => r.type === o.type && r.name === o.name)) {
        rows.push({ type: o.type, name: o.name, sql: `CREATE ${o.type} ${o.name} (id TEXT)` });
      }
    }
  }
  return rows;
}

describe('migration preflight: what a database still needs', () => {
  it('reads what a file makes, and whether it can run twice', () => {
    const p = parseMigration(`
      -- CREATE TABLE in_a_comment (x);
      CREATE TABLE IF NOT EXISTS a (id TEXT);
      CREATE UNIQUE INDEX IF NOT EXISTS a_id ON a (id);
      CREATE TRIGGER IF NOT EXISTS a_keep BEFORE DELETE ON a BEGIN SELECT RAISE(ABORT, 'no'); END;
    `);
    assert.deepEqual(p.objects.map((o) => `${o.type} ${o.name}`), ['table a', 'index a_id', 'trigger a_keep']);
    assert.equal(p.repeatable, true);
    assert.equal(parseMigration('CREATE TABLE b (id TEXT);').repeatable, false);
    const col = parseMigration('ALTER TABLE a ADD COLUMN city TEXT;');
    assert.deepEqual(col.objects, [{ type: 'column', table: 'a', name: 'city' }]);
    assert.equal(col.repeatable, false);
    assert.equal(parseMigration("CREATE TABLE IF NOT EXISTS c (id TEXT); INSERT INTO c VALUES ('x');").repeatable, false);
  });

  it('finds a column in the table it was added to', () => {
    const schema = [{ type: 'table', name: 'a', sql: 'CREATE TABLE a (id TEXT, "city" TEXT, town_name TEXT)' }];
    assert.equal(hasObject(schema, { type: 'column', table: 'a', name: 'city' }), true);
    assert.equal(hasObject(schema, { type: 'column', table: 'a', name: 'town' }), false);
  });

  it('every file in migrations/ can be read, and the version 2 files are all safe to run twice', () => {
    for (const f of files) assert.doesNotThrow(() => parseMigration(f.sql), f.name);
    for (const name of ['053_physical_originals.sql', '056_collector_garden_answers.sql', '057_caretaker_letters_and_door.sql', '058_inquiries.sql', '059_caretaker_door_onboarding.sql']) {
      const p = parseMigration(file(name).sql);
      assert.ok(p.objects.length > 0, name);
      assert.equal(p.repeatable, true, `${name} must stay safe to run twice: it is applied by hand`);
    }
  });

  it('an empty database needs every file, and that is safe', () => {
    const plan = planMigrations(files, [], []);
    assert.ok(plan.filter((p) => p.state === 'missing').length > 40);
    assert.ok(!plan.some((p) => p.state === 'by hand' || p.state === 'partial' || p.state === 'drifted'));
  });

  it('a file applied by hand is seen as done, and one that cannot run twice blocks a blind apply', () => {
    const upTo052 = files.filter((f) => f.name < '053');
    const journal = upTo052.filter((f) => f.name !== '052_living_record.sql').map((f) => f.name);
    const plan = planMigrations(files, journal, schemaOf(upTo052));
    const living = plan.find((p) => p.name === '052_living_record.sql');
    assert.equal(living.state, 'by hand');
    assert.match(living.action, /^record in the journal/);
    assert.equal(safeToApply(plan), false);
    assert.equal(plan.find((p) => p.name === '058_inquiries.sql').action, 'apply');
  });

  it('the journal and the files fully agreeing is safe, and a renamed file is called out', () => {
    const plan = planMigrations(files, files.map((f) => f.name), schemaOf(files));
    assert.ok(plan.every((p) => p.action === 'none'), JSON.stringify(plan.filter((p) => p.action !== 'none')));
    assert.equal(safeToApply(plan), true);
    assert.deepEqual(strayJournalRows(files, ['001_init.sql', '099_gone.sql']), ['099_gone.sql']);
  });
});
