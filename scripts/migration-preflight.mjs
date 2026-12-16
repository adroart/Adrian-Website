#!/usr/bin/env node
/**
 * Read a D1 database and say what it still needs from migrations/. It changes
 * nothing: two SELECTs, one on the migrations journal and one on the schema.
 *
 *   node scripts/migration-preflight.mjs adrian-website-preview          the preview database
 *   node scripts/migration-preflight.mjs adrian-website                  production (read only)
 *   node scripts/migration-preflight.mjs adrian-website --local          the local copy
 *   node scripts/migration-preflight.mjs --journal j.json --schema s.json  from saved answers
 *
 * It runs wrangler with whoever is logged in on this machine. The plan and
 * the reasons are in canon/launch-plan.md, "The database".
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { planMigrations, report, safeToApply, strayJournalRows } from './lib/migrationPlan.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i === -1 ? undefined : args[i + 1]; };
const database = args.find((a, i) => !a.startsWith('--') && !['--journal', '--schema'].includes(args[i - 1]));

function rowsOf(answer) {
  const parsed = typeof answer === 'string' ? JSON.parse(answer) : answer;
  // wrangler answers [{ results: [...] }]; a saved file may be the rows themselves.
  if (Array.isArray(parsed)) return Array.isArray(parsed[0]?.results) ? parsed[0].results : parsed;
  return parsed?.results ?? [];
}

function select(sql) {
  const where = args.includes('--local') ? '--local' : '--remote';
  const out = execFileSync('npx', ['wrangler', 'd1', 'execute', database, where, '--json', '--command', sql], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return rowsOf(out.slice(out.indexOf('[')));
}

let journal;
let schema;
if (flag('--journal') && flag('--schema')) {
  journal = rowsOf(readFileSync(flag('--journal'), 'utf8'));
  schema = rowsOf(readFileSync(flag('--schema'), 'utf8'));
} else if (database) {
  schema = select("SELECT type, name, tbl_name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'");
  journal = schema.some((r) => r.name === 'd1_migrations') ? select('SELECT name FROM d1_migrations ORDER BY id') : [];
} else {
  console.error('Name a database (adrian-website-preview or adrian-website), or pass --journal and --schema files.');
  process.exit(2);
}

const files = readdirSync(join(root, 'migrations')).filter((f) => f.endsWith('.sql')).map((name) => ({ name, sql: readFileSync(join(root, 'migrations', name), 'utf8') }));
const names = journal.map((r) => (typeof r === 'string' ? r : r.name));
const plan = planMigrations(files, names, schema);
console.log(`${database ?? 'saved answers'}: ${names.length} journal rows, ${schema.filter((r) => r.type === 'table').length} tables.`);
console.log(report(plan, strayJournalRows(files, names)));
process.exit(safeToApply(plan) ? 0 : 1);
