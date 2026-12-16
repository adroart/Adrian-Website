/**
 * What a database still needs from migrations/, worked out without changing it
 * (canon/launch-plan.md, "The database").
 *
 * Why this exists: D1 keeps a journal of applied files (d1_migrations), keyed
 * by filename. Several files here were applied by hand with `d1 execute`,
 * which does the work but writes no journal row. So the journal alone cannot
 * say what a database holds, and `wrangler d1 migrations apply` would try to
 * run those files again. Most are safe twice; some are not.
 *
 * For every file this compares three things: is it in the journal, do the
 * things it creates exist, and is it safe to run twice. Pure functions only.
 */

const NAME = '(?:"([^"]+)"|`([^`]+)`|\\[([^\\]]+)\\]|([A-Za-z_][A-Za-z0-9_]*))';

function stripComments(sql) {
  return sql.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/--[^\n]*/g, ' ');
}

const pick = (m, at) => m[at] ?? m[at + 1] ?? m[at + 2] ?? m[at + 3];

/**
 * The tables, indexes, triggers, views and added columns one migration file
 * makes, and whether every statement in it can run twice without failing.
 */
export function parseMigration(sql) {
  const text = stripComments(sql);
  const objects = [];
  let repeatable = true;
  const create = new RegExp(`\\bCREATE\\s+(?:TEMP(?:ORARY)?\\s+)?(?:UNIQUE\\s+)?(TABLE|INDEX|TRIGGER|VIEW)\\s+(IF\\s+NOT\\s+EXISTS\\s+)?${NAME}`, 'gi');
  for (const m of text.matchAll(create)) {
    objects.push({ type: m[1].toLowerCase(), name: pick(m, 3) });
    if (!m[2]) repeatable = false;
  }
  const column = new RegExp(`\\bALTER\\s+TABLE\\s+${NAME}\\s+ADD\\s+(?:COLUMN\\s+)?${NAME}`, 'gi');
  for (const m of text.matchAll(column)) {
    objects.push({ type: 'column', table: pick(m, 1), name: pick(m, 5) });
    repeatable = false; // SQLite has no ADD COLUMN IF NOT EXISTS
  }
  // What this file takes away again: a dropped object, or a table renamed to another name.
  const removed = [];
  const drop = new RegExp(`\\bDROP\\s+(TABLE|INDEX|TRIGGER|VIEW)\\s+(?:IF\\s+EXISTS\\s+)?${NAME}`, 'gi');
  for (const m of text.matchAll(drop)) removed.push({ type: m[1].toLowerCase(), name: pick(m, 2) });
  const rename = new RegExp(`\\bALTER\\s+TABLE\\s+${NAME}\\s+RENAME\\s+TO\\b`, 'gi');
  for (const m of text.matchAll(rename)) removed.push({ type: 'table', name: pick(m, 1) });
  if (/\bALTER\s+TABLE\s+\S+\s+(RENAME|DROP)\b/i.test(text)) repeatable = false;
  if (/\bDROP\s+(TABLE|INDEX|TRIGGER|VIEW)\s+(?!IF\s+EXISTS)/i.test(text)) repeatable = false;
  // Data statements outside a trigger body may not be safe twice; a human reads those.
  const outsideTriggers = text.replace(/\bCREATE\s+TRIGGER[\s\S]*?\bEND\s*;/gi, ' ');
  const writesData = outsideTriggers.split(';').some((statement) => /^\s*(INSERT|UPDATE|DELETE|REPLACE)\b/i.test(statement));
  return { objects, removed, repeatable: repeatable && !writesData, writesData };
}

/** Does the database hold this object? `schema` is rows of sqlite_master: { type, name, tbl_name, sql }. */
export function hasObject(schema, object) {
  if (object.type === 'column') {
    const table = schema.find((r) => r.type === 'table' && r.name === object.table);
    return !!table && new RegExp(`[\\s(,"\`\\[]${object.name}["\`\\]]?\\s`, 'i').test(` ${table.sql ?? ''} `);
  }
  return schema.some((r) => r.type === object.type && r.name === object.name);
}

/**
 * One line per migration file, oldest first.
 *   state 'journaled'  the journal says it ran and nothing it makes is missing.
 *   state 'by hand'    not in the journal, yet everything it makes is there.
 *   state 'partial'    some of what it makes is there and some is not. Stop and read.
 *   state 'missing'    not applied.
 *   state 'drifted'    the journal says it ran, yet something it makes is gone.
 *   state 'unknown'    it makes nothing this can look for (data only). Go by the journal.
 * action says what to do before `wrangler d1 migrations apply` is safe.
 */
export function planMigrations(files, journal, schema) {
  const journaled = new Set(journal);
  const ordered = files.slice().sort((a, b) => a.name.localeCompare(b.name)).map((f) => ({ ...f, parsed: parseMigration(f.sql) }));
  return ordered
    .map(({ name, parsed: whole }, at) => {
      // Scaffolding does not count: anything this file or a later one drops or renames away
      // (a rebuilt table's "_new" copy, a guard table, an index a later file replaces).
      const gone = ordered.slice(at).flatMap((f) => f.parsed.removed);
      const lasting = whole.objects.filter((o) => !gone.some((g) => g.type === (o.type === 'column' ? 'table' : o.type) && g.name === (o.type === 'column' ? o.table : o.name)));
      const parsed = { ...whole, objects: lasting };
      const present = parsed.objects.filter((o) => hasObject(schema, o));
      const absent = parsed.objects.filter((o) => !hasObject(schema, o));
      const inJournal = journaled.has(name);
      let state;
      if (parsed.objects.length === 0) state = inJournal ? 'journaled' : 'unknown';
      else if (inJournal) state = absent.length ? 'drifted' : 'journaled';
      else if (absent.length === 0) state = 'by hand';
      else if (present.length === 0) state = 'missing';
      else state = 'partial';

      let action = 'none';
      if (state === 'missing') action = 'apply';
      else if (state === 'by hand') action = parsed.repeatable ? 'apply (safe twice) or record in the journal' : 'record in the journal, never run again';
      else if (state === 'partial') action = parsed.repeatable ? 'apply (safe twice)' : 'stop: read the file and the database by hand';
      else if (state === 'drifted') action = 'stop: something this file made is gone';
      else if (state === 'unknown') action = 'read the file: it only changes data';
      return { name, state, action, repeatable: parsed.repeatable, absent: absent.map(label), inJournal };
    });
}

const label = (o) => (o.type === 'column' ? `column ${o.table}.${o.name}` : `${o.type} ${o.name}`);

/** Journal rows that match no file here: a rename, or another repository writing this database. */
export function strayJournalRows(files, journal) {
  const names = new Set(files.map((f) => f.name));
  return journal.filter((n) => !names.has(n));
}

/** True when `wrangler d1 migrations apply` can run as it is: nothing to stop for, nothing unsafe to repeat. */
export function safeToApply(plan) {
  return plan.every((p) => !p.action.startsWith('stop') && !p.action.startsWith('record') && p.state !== 'unknown');
}

export function report(plan, stray = []) {
  const lines = [];
  const counts = {};
  for (const p of plan) counts[p.state] = (counts[p.state] ?? 0) + 1;
  lines.push(`${plan.length} migration files: ${Object.entries(counts).map(([k, v]) => `${v} ${k}`).join(', ')}.`);
  for (const p of plan.filter((x) => x.action !== 'none')) {
    lines.push(`  ${p.name}  ${p.state}  ->  ${p.action}${p.absent.length && p.state !== 'missing' ? `  (absent: ${p.absent.join(', ')})` : ''}`);
  }
  for (const name of stray) lines.push(`  journal row with no file here: ${name}`);
  lines.push(safeToApply(plan) && !stray.length
    ? 'Safe: `wrangler d1 migrations apply` will run only what is missing or safe to repeat.'
    : 'Not safe to run `wrangler d1 migrations apply` as it is. Settle the lines above first.');
  return lines.join('\n');
}
