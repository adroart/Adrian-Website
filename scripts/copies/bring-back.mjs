#!/usr/bin/env node
/**
 * Bring the whole living site back on any computer or rented server, from the
 * copy alone, with no Cloudflare account. For a technical helper.
 *
 *   npm ci && npm run build
 *   npm run copies:bring-back -- --copy <the folder> --envelope custody-envelope.json --to ./brought-back
 *
 * Or, with the cards instead of the envelope (only accounts, pieces and history come back):
 *
 *   npm run copies:bring-back -- --copy <the folder> --cards --to ./brought-back
 *
 * It asks for the words, opens the newest database copy, rebuilds the
 * database and the file stores in --to, and prints the command that starts the
 * site. The engine that runs it (workerd, inside wrangler) is open source and
 * runs here, not at Cloudflare.
 */
import { randomBytes } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { Miniflare } from 'miniflare';
import { keyFromCards } from '../../utils/cards.ts';
import { cardTrouble } from '../../utils/cardsPaper.ts';
import { openCustodyEnvelope } from '../../utils/custodyEnvelope.ts';
import { lockedHeader, openDatabase, openFile, restoreStatements } from '../../utils/wholeCopy.ts';
import { COPIED_BUCKETS } from '../../functions/api/_lib/safeCopies.js';

const REPO = resolve(fileURLToPath(new URL('../..', import.meta.url)));

/** Rebuild one database copy in a SQLite file that holds nothing yet. */
export function rebuildDatabase(file, copy) {
  const db = new DatabaseSync(file);
  try {
    const there = db.prepare("SELECT count(*) AS n FROM sqlite_master WHERE name NOT LIKE '\\_cf\\_%' ESCAPE '\\' AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\'").get().n;
    if (there) throw new Error('That place already has a database in it. Choose an empty folder.');
    const all = restoreStatements(copy);
    const isSwitch = (statement) => statement.startsWith('PRAGMA'); // these do nothing inside a transaction
    for (const statement of all.filter(isSwitch)) db.exec(statement);
    db.exec('BEGIN');
    for (const statement of all) if (!isSwitch(statement)) db.exec(statement);
    db.exec('COMMIT');
    const loose = db.prepare('PRAGMA foreign_key_check').all().length;
    if (loose) console.log(`Note: ${loose} rows point at something that is not in the copy. They were like that when it was made.`);
    if (db.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok') throw new Error('The rebuilt database is not sound.');
  } finally { db.close(); }
}

export async function bringBack({ copyDir, envelope, passphrase, cards, to, log = console.log }) {
  const folder = cards ? 'handover' : 'private/database';
  const newest = existsSync(join(copyDir, folder)) && readdirSync(join(copyDir, folder)).filter((n) => n.endsWith('.locked')).sort().at(-1);
  if (!newest) throw new Error(`There is no locked copy in ${folder}.`);
  const locked = readFileSync(join(copyDir, folder, newest));
  // The cards open the handover file and nothing else, so the new site starts with its own fresh keys.
  const keys = cards
    ? { registryRecoveryExportKeyB64: randomBytes(32).toString('base64'), registryRecoveryExportKeyId: 'new-1', ownershipCodeKeys: [{ version: 1, keyB64: randomBytes(32).toString('base64') }] }
    : await openCustodyEnvelope({ passphrase, envelope });
  const key = { key: keys.registryRecoveryExportKeyB64, keyId: keys.registryRecoveryExportKeyId };
  const copy = await openDatabase(locked, cards ? { key: await keyFromCards(cards), keyId: lockedHeader(locked).header.keyId } : key);

  if (existsSync(to) && readdirSync(to).length) throw new Error('Choose an empty or new folder for --to.');
  mkdirSync(to, { recursive: true });
  const config = readFileSync(join(REPO, 'wrangler.toml'), 'utf8').split('[env.preview]')[0];
  const databaseId = /database_id = "([^"]+)"/.exec(config)[1];
  const bucketNames = Object.fromEntries([...config.matchAll(/binding = "([^"]+)"\nbucket_name = "([^"]+)"/g)].map((m) => [m[1], m[2]]));
  const state = join(to, 'state');
  const mf = new Miniflare({
    modules: true, script: 'export default { fetch: () => new Response(null) }',
    d1Databases: { DB: databaseId }, d1Persist: join(state, 'v3/d1'),
    r2Buckets: bucketNames, r2Persist: join(state, 'v3/r2'),
  });
  let files = 0;
  try {
    await (await mf.getD1Database('DB')).prepare('SELECT 1').all(); // makes the empty file
    const put = async (group, name, type, bytes) => {
      const bucket = await mf.getR2Bucket(COPIED_BUCKETS[group].binding);
      await bucket.put(name, bytes, { httpMetadata: { contentType: type } });
      files += 1;
    };
    const lockedFiles = join(copyDir, 'private/files');
    for (const name of !cards && existsSync(lockedFiles) ? readdirSync(lockedFiles) : []) {
      if (!name.endsWith('.locked')) continue;
      const file = await openFile(readFileSync(join(lockedFiles, name)), key);
      await put('private', file.key, file.type, file.bytes);
    }
    const index = existsSync(join(copyDir, 'file-names.json')) ? JSON.parse(readFileSync(join(copyDir, 'file-names.json'), 'utf8')) : {};
    let absent = 0;
    for (const [path, { bucket, key: name, type }] of Object.entries(index)) {
      // The private GitHub copy has only the smaller pictures. They will do.
      const smaller = `site/media/${name}`;
      const full = existsSync(join(copyDir, path));
      if (full || existsSync(join(copyDir, smaller))) {
        await put(bucket, name, full ? type : name.startsWith('image/') ? 'image/webp' : type, readFileSync(join(copyDir, full ? path : smaller)));
      } else absent += 1;
    }
    if (absent) log(`Note: ${absent} pictures or songs are not in this copy.`);
  } finally { await mf.dispose(); }

  const d1 = join(state, 'v3/d1/miniflare-D1DatabaseObject');
  const file = readdirSync(d1).find((n) => n.endsWith('.sqlite') && n !== 'metadata.sqlite');
  rebuildDatabase(join(d1, file), copy);

  // The program, beside the state, so nothing in the repository is changed.
  const app = join(to, 'app');
  mkdirSync(app);
  for (const name of ['functions', 'utils', 'data', 'lib', 'types.ts', 'launchFlags.ts', 'package.json', 'tsconfig.json', 'wrangler.toml', 'node_modules']) {
    if (existsSync(join(REPO, name))) symlinkSync(join(REPO, name), join(app, name));
  }
  cpSync(join(REPO, 'dist'), join(app, 'dist'), { recursive: true, filter: (from) => !/dist\/(_worker\.js|_shared-allowance)/.test(from) });
  // Pictures are asked for at /media, which functions/media answers here.
  const redirects = join(app, 'dist/_redirects');
  writeFileSync(redirects, readFileSync(redirects, 'utf8').split('\n').filter((l) => !l.startsWith('/media/')).join('\n'));
  const random = () => randomBytes(32).toString('base64url');
  writeFileSync(join(app, '.dev.vars'), `${Object.entries({
    RUNS_OUTSIDE_CLOUDFLARE: 'true',
    BETTER_AUTH_SECRET: random(),
    REGISTRY_STEP_UP_SECRET: random(),
    REGISTRY_RECOVERY_EXPORT_KEY: key.key,
    REGISTRY_RECOVERY_EXPORT_KEY_ID: key.keyId,
    ...Object.fromEntries((keys.ownershipCodeKeys ?? []).map((k) => [`OWNERSHIP_CODE_KEY_V${k.version}`, k.keyB64])),
    OWNERSHIP_CODE_ACTIVE_KEY_VERSION: String(Math.max(1, ...(keys.ownershipCodeKeys ?? []).map((k) => k.version))),
    ARTWORK_REGISTRY_ADMIN_ENABLED: 'true',
    'ADMIN_EMAILS': 'fill-in@your-address',
    'BETTER_AUTH_URL': 'http://localhost:8788',
  }).map(([k, v]) => `${k}=${v}`).join('\n')}\n`, { mode: 0o600 });
  const rows = Object.values(copy.tables).reduce((n, t) => n + t.rows.length, 0);
  log(`Rebuilt from the copy of ${copy.madeAt.slice(0, 10)}: ${Object.keys(copy.tables).length} tables, ${rows} rows, ${files} files.`);
  return { copy, app, state, rows, files };
}

export const startArgs = ({ app, state, port = 8788, ip = '127.0.0.1' }) => [
  'pages', 'dev', join(app, 'dist'), '--port', String(port), '--ip', ip, '--persist-to', state,
  '--compatibility-date', '2024-09-23', '--compatibility-flag', 'nodejs_compat', '--compatibility-flag', 'enable_request_signal',
];

async function words(question) {
  const ask = createInterface({ input: process.stdin, output: process.stderr });
  const said = await ask.question(question);
  ask.close();
  return said.trim();
}

async function cardWords() {
  const cards = [];
  for (;;) {
    const said = await words(`Card ${cards.length + 1}, all twenty words (or just press Enter when there are no more): `);
    if (!said) return cards;
    cards.push(said);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const at = (name) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? null : process.argv[i + 1]; };
  const [copyDir, envelope, to] = [at('copy'), at('envelope'), at('to')].map((p) => p && resolve(p));
  const withCards = process.argv.includes('--cards');
  if (!copyDir || !(envelope || withCards) || !to) {
    console.error('Use: npm run copies:bring-back -- --copy <folder> --envelope <custody-envelope.json> --to <new folder>\n or: npm run copies:bring-back -- --copy <folder> --cards --to <new folder>');
    process.exit(1);
  }
  if (!existsSync(join(REPO, 'dist/index.html'))) { console.error('Run "npm run build" first.'); process.exit(1); }
  try {
    const { app, state } = await bringBack({
      copyDir, to,
      ...(withCards ? { cards: await cardWords() }
        : { envelope: JSON.parse(readFileSync(envelope, 'utf8')), passphrase: process.env.COPY_WORDS || await words('The six words, with a space between each: ') }),
    });
    console.log(`\nOpen ${join(app, '.dev.vars')} and put your own email in ADMIN_EMAILS. Keep that file private.\nThen start the site:\n\n  cd ${app} && npx wrangler ${startArgs({ app, state }).join(' ')}\n\nand open http://localhost:8788`);
  } catch (error) {
    console.error(error.message === 'custody_envelope_cannot_open' ? 'The envelope did not open. Check each word against the paper.' : /^cards?_/.test(error.message) ? cardTrouble(error) : error.message);
    process.exit(1);
  }
}
