#!/usr/bin/env node
/**
 * Launch day, row 8c: words people left at adrianrasmussen.com/v2 before launch
 * are in the preview's database. This lists them, and writes the SQL for the
 * ones Adrian chooses. It changes no database.
 *
 *   node scripts/v2/launch-words.mjs list --out <private folder>
 *       reads both databases, writes words.json and words.txt there
 *   node scripts/v2/launch-words.mjs write --out <same folder> --keep id,id,...
 *       writes carry-over.sql there, from words.json
 *
 * The folder holds people's words, and the emails guests left: keep it outside the repository.
 * Steps, with what needs his yes: canon/launch-plan.md, "Words left before launch".
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { carryOverSql, listWords, WORD_TABLES } from '../lib/wordsCarryOver.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const [mode, ...args] = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i === -1 ? undefined : args[i + 1]; };
const stop = (say) => { console.error(say); process.exit(2); };

if (!['list', 'write'].includes(mode) || !flag('--out')) stop('Say "list" or "write", and --out <private folder>.');
const out = resolve(flag('--out'));
if (!relative(root, out).startsWith('..')) stop('Choose a folder outside the repository: it will hold people\'s words.');

function rows(database, sql) {
  const text = execFileSync('npx', ['wrangler', 'd1', 'execute', database, '--remote', '--json', '--command', sql], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return JSON.parse(text.slice(text.indexOf('[')))[0].results;
}

if (mode === 'list') {
  const preview = (sql) => rows('adrian-website-preview', sql);
  const live = (sql) => rows('adrian-website', sql);
  const from = Object.fromEntries(WORD_TABLES.map((t) => [t, preview(`SELECT * FROM ${t}`)]));
  from.user = preview('SELECT id, email FROM user');
  from.removed = preview('SELECT post_id FROM piece_wall_keeper_removals WHERE restored_at IS NULL').map((r) => r.post_id);
  const to = {
    user: live('SELECT id, email FROM user'),
    codes: live('SELECT public_code FROM keeper_pieces WHERE public_code IS NOT NULL').map((r) => r.public_code),
  };
  const list = listWords(from, to);
  const say = (e) => [
    `${e.post.id}   ${e.post.created_at.slice(0, 10)}   ${e.post.artwork_id}${e.post.parent_id ? `   answers ${e.post.parent_id}` : ''}`,
    `${e.name || '(no name)'}: ${e.post.body}`,
    e.additions ? `(${e.additions} written on under it, comes along)` : '',
    e.additionsLeft ? `(${e.additionsLeft} written on under it, stays behind)` : '',
    e.why ? `STAYS BEHIND: ${e.why}` : '',
  ].filter(Boolean).join('\n');
  mkdirSync(out, { recursive: true, mode: 0o700 });
  writeFileSync(join(out, 'words.json'), JSON.stringify(list, null, 2), { mode: 0o600 });
  writeFileSync(join(out, 'words.txt'), `${list.map(say).join('\n\n')}\n`, { mode: 0o600 });
  console.log(`${list.length} left at /v2, ${list.filter((e) => e.can).length} can come. Read ${join(out, 'words.txt')}`);
} else {
  const keep = (flag('--keep') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!keep.length) stop('Say which to keep: --keep id,id,...');
  const sql = carryOverSql(JSON.parse(readFileSync(join(out, 'words.json'), 'utf8')), keep);
  const file = join(out, 'carry-over.sql');
  writeFileSync(file, sql, { mode: 0o600 });
  console.log(`Wrote ${keep.length} to ${file}. With his yes:\n  npx wrangler d1 execute adrian-website --remote --file ${file}`);
}
